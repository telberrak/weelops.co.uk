import type { Response } from 'express';
import {
  createWheelSchema,
  updateWheelSchema,
  wheelListQuerySchema,
} from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { toNumber } from '../lib/decimal';
import {
  computeDte,
  computeWheelMetrics,
} from '../utils/wheelCalculations';
import { getQuote } from '../services/marketDataService';
import { assertCanCreateWheel, EntitlementError } from '../services/entitlementService';
import { param } from '../utils/params';

function serializeWheel(
  wheel: Record<string, unknown> | null,
  metrics?: ReturnType<typeof computeWheelMetrics>
) {
  if (!wheel) return null;
  const trades = (wheel.trades as Record<string, unknown>[] | undefined) ?? [];
  return {
    ...wheel,
    targetCostBasis: wheel.targetCostBasis ? toNumber(wheel.targetCostBasis as never) : null,
    totalPremiumCollected: toNumber(wheel.totalPremiumCollected as never),
    underlying: wheel.underlying,
    trades: trades.map((t) => ({
      ...t,
      premium: toNumber(t.premium as never),
      strike: t.strike ? toNumber(t.strike as never) : null,
      ivAtOpen: t.ivAtOpen ? toNumber(t.ivAtOpen as never) : null,
      deltaAtOpen: t.deltaAtOpen ? toNumber(t.deltaAtOpen as never) : null,
    })),
    ...(metrics ?? {}),
  };
}

async function fetchWheel(id: string, userId: string) {
  return prisma.wheel.findFirst({
    where: { id, account: { userId } },
    include: {
      underlying: true,
      account: { select: { id: true, name: true } },
      trades: { orderBy: { openDate: 'asc' } },
    },
  });
}

export async function listWheels(req: AuthRequest, res: Response) {
  const query = wheelListQuerySchema.parse(req.query);
  const where = {
    account: { userId: req.userId },
    ...(query.status && { status: query.status }),
    ...(query.accountId && { accountId: query.accountId }),
    ...(query.ticker && {
      underlying: { ticker: { contains: query.ticker.toUpperCase() } },
    }),
  };

  const [wheels, total] = await Promise.all([
    prisma.wheel.findMany({
      where,
      include: { underlying: true, account: { select: { name: true } }, trades: true },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      orderBy: { startDate: 'desc' },
    }),
    prisma.wheel.count({ where }),
  ]);

  const data = wheels.map((w) => {
    const metrics = computeWheelMetrics(w, w.trades);
    return serializeWheel({ ...w, trades: w.trades }, metrics);
  });

  res.json({
    data,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  });
}

export async function getWheel(req: AuthRequest, res: Response) {
  const wheel = await fetchWheel(param(req, 'id'), req.userId!);
  if (!wheel) {
    res.status(404).json({ error: 'Wheel not found' });
    return;
  }
  const metrics = computeWheelMetrics(wheel, wheel.trades);
  res.json(serializeWheel(wheel, metrics));
}

export async function getWheelSummary(req: AuthRequest, res: Response) {
  const wheel = await fetchWheel(param(req, 'id'), req.userId!);
  if (!wheel) {
    res.status(404).json({ error: 'Wheel not found' });
    return;
  }
  res.json(computeWheelMetrics(wheel, wheel.trades));
}

export async function createWheel(req: AuthRequest, res: Response) {
  try {
    const body = createWheelSchema.parse(req.body);
    await assertCanCreateWheel(req.userId!);
  const account = await prisma.account.findFirst({
    where: { id: body.accountId, userId: req.userId },
  });
  if (!account) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }

  let underlying = await prisma.underlying.findUnique({
    where: { ticker: body.ticker },
  });
  if (!underlying) {
    underlying = await prisma.underlying.create({
      data: {
        ticker: body.ticker,
        companyName: body.companyName,
        sector: body.sector,
      },
    });
  }

  const wheel = await prisma.wheel.create({
    data: {
      accountId: body.accountId,
      underlyingId: underlying.id,
      notes: body.notes,
      targetCostBasis: body.targetCostBasis,
    },
    include: { underlying: true, trades: true },
  });
  res.status(201).json(serializeWheel(wheel));
  } catch (e) {
    if (e instanceof EntitlementError) {
      res.status(e.status).json({ error: e.message, code: e.code });
      return;
    }
    throw e;
  }
}

export async function updateWheel(req: AuthRequest, res: Response) {
  const body = updateWheelSchema.parse(req.body);
  const existing = await fetchWheel(param(req, 'id'), req.userId!);
  if (!existing) {
    res.status(404).json({ error: 'Wheel not found' });
    return;
  }
  const wheel = await prisma.wheel.update({
    where: { id: param(req, 'id') },
    data: body,
    include: { underlying: true, trades: true },
  });
  res.json(serializeWheel(wheel, computeWheelMetrics(wheel, wheel.trades)));
}

export async function deleteWheel(req: AuthRequest, res: Response) {
  const existing = await fetchWheel(param(req, 'id'), req.userId!);
  if (!existing) {
    res.status(404).json({ error: 'Wheel not found' });
    return;
  }
  await prisma.wheel.delete({ where: { id: param(req, 'id') } });
  res.status(204).send();
}

export async function getDashboardWheels(req: AuthRequest, res: Response) {
  const wheels = await prisma.wheel.findMany({
    where: { account: { userId: req.userId }, status: 'ACTIVE' },
    include: {
      underlying: true,
      trades: { orderBy: { openDate: 'desc' } },
    },
  });

  const enriched = await Promise.all(
    wheels.map(async (w) => {
      const metrics = computeWheelMetrics(w, w.trades);
      const openTrade = w.trades.find((t) => !t.closeDate);
      let currentPrice = 0;
      try {
        const quote = await getQuote(w.underlying.ticker);
        currentPrice = (quote as { price: number }).price;
      } catch {
        /* market data optional */
      }
      const strike = openTrade?.strike ? toNumber(openTrade.strike) : 0;
      const distanceToStrike =
        strike && currentPrice
          ? ((currentPrice - strike) / strike) * 100
          : null;

      return {
        id: w.id,
        ticker: w.underlying.ticker,
        companyName: w.underlying.companyName,
        phase: metrics.currentPhase,
        strike,
        expiry: openTrade?.expiry,
        dte: computeDte(openTrade?.expiry),
        premiumCollected: metrics.totalPremiumCollected,
        currentPrice,
        distanceToStrike,
        status: w.status,
      };
    })
  );

  res.json(enriched);
}
