import type { Response } from 'express';
import { updateUnderlyingSchema } from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { param } from '../utils/params';
import { refreshUserEarnings } from '../services/earningsService';

export async function updateUnderlying(req: AuthRequest, res: Response) {
  const ticker = param(req, 'ticker').toUpperCase();
  const body = updateUnderlyingSchema.parse(req.body);

  const underlying = await prisma.underlying.findUnique({ where: { ticker } });
  if (!underlying) {
    res.status(404).json({ error: 'Underlying not found' });
    return;
  }

  const hasAccess = await prisma.wheel.findFirst({
    where: { underlyingId: underlying.id, account: { userId: req.userId } },
  });
  if (!hasAccess) {
    res.status(404).json({ error: 'Underlying not found' });
    return;
  }

  const updated = await prisma.underlying.update({
    where: { ticker },
    data: {
      earningsDate: body.earningsDate,
      companyName: body.companyName,
      sector: body.sector,
    },
  });

  res.json(updated);
}

export async function earningsCalendar(req: AuthRequest, res: Response) {
  const underlyings = await prisma.underlying.findMany({
    where: {
      wheels: { some: { account: { userId: req.userId } } },
      earningsDate: { not: null },
    },
    orderBy: { earningsDate: 'asc' },
    select: {
      ticker: true,
      companyName: true,
      earningsDate: true,
      sector: true,
    },
  });

  res.json(
    underlyings.map((u) => ({
      ...u,
      daysUntil: u.earningsDate
        ? Math.ceil((u.earningsDate.getTime() - Date.now()) / 86400000)
        : null,
    }))
  );
}

export async function refreshEarnings(req: AuthRequest, res: Response) {
  if (!process.env.FINNHUB_API_KEY) {
    res.status(503).json({
      error: 'Earnings auto-fetch not configured. Set FINNHUB_API_KEY.',
    });
    return;
  }
  const result = await refreshUserEarnings(req.userId!);
  res.json(result);
}
