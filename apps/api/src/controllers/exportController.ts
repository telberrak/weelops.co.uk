import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { toNumber } from '../lib/decimal';
import { assertFeature } from '../services/entitlementService';

function csvEscape(value: unknown): string {
  const s = value == null ? '' : String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function exportTradesCsv(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'csvExport');

  const trades = await prisma.trade.findMany({
    where: { account: { userId: req.userId } },
    orderBy: { openDate: 'desc' },
    include: { wheel: { include: { underlying: true } } },
  });

  const headers = [
    'ticker',
    'tradeType',
    'openDate',
    'closeDate',
    'expiry',
    'strike',
    'contracts',
    'premium',
    'status',
    'wheelId',
  ];

  const rows = trades.map((t) =>
    [
      t.ticker,
      t.tradeType,
      t.openDate.toISOString().slice(0, 10),
      t.closeDate?.toISOString().slice(0, 10) ?? '',
      t.expiry?.toISOString().slice(0, 10) ?? '',
      t.strike ? toNumber(t.strike) : '',
      t.contracts,
      toNumber(t.premium),
      t.closeDate ? 'closed' : 'open',
      t.wheelId ?? '',
    ]
      .map(csvEscape)
      .join(',')
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="wheeldesk-trades.csv"');
  res.send([headers.join(','), ...rows].join('\n'));
}

export async function exportMonthlyIncomeCsv(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'csvExport');

  const trades = await prisma.trade.findMany({
    where: {
      account: { userId: req.userId },
      closeDate: { not: null },
    },
    select: { closeDate: true, premium: true, contracts: true, multiplier: true },
  });

  const byMonth = new Map<string, number>();
  for (const t of trades) {
    if (!t.closeDate) continue;
    const key = `${t.closeDate.getFullYear()}-${String(t.closeDate.getMonth() + 1).padStart(2, '0')}`;
    const income = toNumber(t.premium) * t.contracts * t.multiplier;
    byMonth.set(key, (byMonth.get(key) ?? 0) + income);
  }

  const sorted = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b));
  const lines = ['month,premium_income', ...sorted.map(([m, v]) => `${m},${v.toFixed(2)}`)];

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="wheeldesk-monthly-income.csv"');
  res.send(lines.join('\n'));
}
