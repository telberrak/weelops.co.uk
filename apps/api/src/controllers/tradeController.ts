import type { Response } from 'express';
import {
  createTradeSchema,
  tradeListQuerySchema,
  updateTradeSchema,
} from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { decimal, toNumber } from '../lib/decimal';
import { syncWheelFromTrades } from '../services/wheelSyncService';
import { applyTradeAutomation } from '../services/tradeAutomationService';
import { assertFeature } from '../services/entitlementService';
import { markOpenPositions } from '../services/markToMarketService';
import { param } from '../utils/params';

function serializeTrade(t: Awaited<ReturnType<typeof prisma.trade.findFirst>>) {
  if (!t) return null;
  return {
    ...t,
    premium: toNumber(t.premium),
    strike: t.strike ? toNumber(t.strike) : null,
    ivAtOpen: t.ivAtOpen ? toNumber(t.ivAtOpen) : null,
    deltaAtOpen: t.deltaAtOpen ? toNumber(t.deltaAtOpen) : null,
  };
}

export async function listTrades(req: AuthRequest, res: Response) {
  const query = tradeListQuerySchema.parse(req.query);
  const where = {
    account: { userId: req.userId },
    ...(query.wheelId && { wheelId: query.wheelId }),
    ...(query.accountId && { accountId: query.accountId }),
    ...(query.ticker && { ticker: query.ticker.toUpperCase() }),
    ...(query.tradeType && { tradeType: query.tradeType }),
    ...(query.status === 'open' && { closeDate: null }),
    ...(query.status === 'closed' && { closeDate: { not: null } }),
    ...(query.from || query.to
      ? {
          openDate: {
            ...(query.from && { gte: query.from }),
            ...(query.to && { lte: query.to }),
          },
        }
      : {}),
  };

  const [trades, total] = await Promise.all([
    prisma.trade.findMany({
      where,
      orderBy: { openDate: 'desc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { wheel: { include: { underlying: true } } },
    }),
    prisma.trade.count({ where }),
  ]);

  res.json({
    data: trades.map(serializeTrade),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  });
}

export async function getTrade(req: AuthRequest, res: Response) {
  const trade = await prisma.trade.findFirst({
    where: { id: param(req, 'id'), account: { userId: req.userId } },
    include: { wheel: { include: { underlying: true } }, rolledFrom: true, rolledTo: true },
  });
  if (!trade) {
    res.status(404).json({ error: 'Trade not found' });
    return;
  }
  res.json(serializeTrade(trade));
}

export async function createTrade(req: AuthRequest, res: Response) {
  const body = createTradeSchema.parse(req.body);
  const wheel = await prisma.wheel.findFirst({
    where: { id: body.wheelId, account: { userId: req.userId } },
    include: { trades: true },
  });
  if (!wheel) {
    res.status(404).json({ error: 'Wheel not found' });
    return;
  }

  const trade = await prisma.$transaction(async (tx) => {
    const created = await tx.trade.create({
      data: {
        wheelId: body.wheelId,
        accountId: body.accountId,
        tradeType: body.tradeType,
        ticker: body.ticker,
        optionType: body.optionType ?? undefined,
        strike: body.strike != null ? decimal(body.strike) : undefined,
        expiry: body.expiry ?? undefined,
        dte: body.dte,
        premium: decimal(body.premium),
        contracts: body.contracts,
        multiplier: body.multiplier,
        openDate: body.openDate,
        closeDate: body.closeDate ?? undefined,
        closeReason: body.closeReason ?? undefined,
        ivAtOpen: body.ivAtOpen != null ? decimal(body.ivAtOpen) : undefined,
        deltaAtOpen: body.deltaAtOpen != null ? decimal(body.deltaAtOpen) : undefined,
        brokerTradeId: body.brokerTradeId ?? undefined,
        notes: body.notes,
      },
    });

    if (body.rollFromTradeId) {
      await tx.trade.update({
        where: { id: body.rollFromTradeId },
        data: {
          rollToTradeId: created.id,
          closeReason: 'ROLLED',
          closeDate: body.openDate,
        },
      });
    }

    await applyTradeAutomation(created, tx);
    await syncWheelFromTrades(body.wheelId, tx);

    return created;
  });

  res.status(201).json(serializeTrade(trade));
}

export async function updateTrade(req: AuthRequest, res: Response) {
  const body = updateTradeSchema.parse(req.body);
  const existing = await prisma.trade.findFirst({
    where: { id: param(req, 'id'), account: { userId: req.userId } },
  });
  if (!existing) {
    res.status(404).json({ error: 'Trade not found' });
    return;
  }

  const trade = await prisma.$transaction(async (tx) => {
    const updated = await tx.trade.update({
      where: { id: param(req, 'id') },
      data: {
        ...body,
        premium: body.premium != null ? decimal(body.premium) : undefined,
        strike: body.strike != null ? decimal(body.strike) : undefined,
      },
    });
    await syncWheelFromTrades(existing.wheelId, tx);
    return updated;
  });
  res.json(serializeTrade(trade));
}

export async function deleteTrade(req: AuthRequest, res: Response) {
  const existing = await prisma.trade.findFirst({
    where: { id: param(req, 'id'), account: { userId: req.userId } },
  });
  if (!existing) {
    res.status(404).json({ error: 'Trade not found' });
    return;
  }
  await prisma.$transaction(async (tx) => {
    await tx.trade.delete({ where: { id: param(req, 'id') } });
    await syncWheelFromTrades(existing.wheelId, tx);
  });
  res.status(204).send();
}

export async function listOpenPositions(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'openPositions');

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.userId },
    select: { settings: true },
  });
  const broker = (user.settings as { marketDataBroker?: string }).marketDataBroker;

  const trades = await prisma.trade.findMany({
    where: {
      account: { userId: req.userId },
      closeDate: null,
      tradeType: { in: ['SELL_PUT', 'SELL_CALL', 'BUY_PUT', 'BUY_CALL'] },
    },
    include: { wheel: { include: { underlying: true } } },
    orderBy: { expiry: 'asc' },
  });

  const inputs = trades.map((t) => ({
    id: t.id,
    ticker: t.ticker,
    tradeType: t.tradeType,
    strike: t.strike ? toNumber(t.strike) : 0,
    expiry: t.expiry,
    premium: toNumber(t.premium),
    contracts: t.contracts,
    multiplier: t.multiplier,
  }));

  const marked = await markOpenPositions(inputs, broker);

  res.json({
    data: marked.map((p) => ({
      id: p.id,
      ticker: p.ticker,
      tradeType: p.tradeType,
      strike: p.strike,
      expiry: trades.find((t) => t.id === p.id)?.expiry ?? null,
      dte: p.dte,
      contracts: p.contracts,
      premium: p.premium,
      mark: p.mark,
      currentPrice: p.currentPrice,
      unrealizedPl: p.unrealizedPl,
      wheelId: trades.find((t) => t.id === p.id)?.wheelId,
    })),
  });
}
