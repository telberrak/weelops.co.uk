import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { toNumber } from '../lib/decimal';
import {
  computeWheelMetrics,
  isTradeWin,
} from '../utils/wheelCalculations';
import {
  rankCspCandidates,
  tickersForUser,
} from '../services/capitalAllocatorService';

export async function getPortfolio(req: AuthRequest, res: Response) {
  const wheels = await prisma.wheel.findMany({
    where: { account: { userId: req.userId } },
    include: { trades: true },
  });

  let totalRealizedPnl = 0;
  let capitalAtRisk = 0;
  let totalWins = 0;
  let totalClosed = 0;
  let returnSum = 0;

  for (const w of wheels) {
    const m = computeWheelMetrics(w, w.trades);
    totalRealizedPnl += m.totalPremiumCollected;
    if (w.status === 'ACTIVE') capitalAtRisk += m.capitalAtRisk;
    returnSum += m.annualizedReturn;
    const closed = w.trades.filter((t) => t.closeDate);
    totalClosed += closed.length;
    totalWins += closed.filter((t) => isTradeWin(t, w.trades)).length;
  }

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthlyTrades = await prisma.trade.findMany({
    where: {
      account: { userId: req.userId },
      openDate: { gte: monthStart },
      tradeType: { in: ['SELL_PUT', 'SELL_CALL'] },
    },
  });
  const monthlyPremiumIncome = monthlyTrades.reduce(
    (s, t) => s + toNumber(t.premium) * t.contracts * t.multiplier,
    0
  );

  const activeWheelsCount = wheels.filter((w) => w.status === 'ACTIVE').length;

  res.json({
    totalRealizedPnl,
    capitalAtRisk,
    wheelWinRate: totalClosed > 0 ? (totalWins / totalClosed) * 100 : 0,
    avgReturn: wheels.length > 0 ? returnSum / wheels.length : 0,
    activeWheelsCount,
    monthlyPremiumIncome,
  });
}

export async function getTickerAnalytics(req: AuthRequest, res: Response) {
  const ticker = (Array.isArray(req.params.ticker) ? req.params.ticker[0] : req.params.ticker)!.toUpperCase();
  const wheels = await prisma.wheel.findMany({
    where: {
      account: { userId: req.userId },
      underlying: { ticker },
    },
    include: { trades: true, underlying: true },
  });

  const summaries = wheels.map((w) => computeWheelMetrics(w, w.trades));
  const totalPremium = summaries.reduce((s, m) => s + m.totalPremiumCollected, 0);
  const returns = summaries.map((m) => m.annualizedReturn);
  const assignments = wheels.filter((w) =>
    w.trades.some((t) => t.closeReason === 'ASSIGNED')
  ).length;

  res.json({
    ticker,
    totalWheels: wheels.length,
    totalPremiumCollected: totalPremium,
    avgAnnualizedReturn:
      returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0,
    bestReturn: returns.length > 0 ? Math.max(...returns) : 0,
    worstReturn: returns.length > 0 ? Math.min(...returns) : 0,
    assignmentRate: wheels.length > 0 ? (assignments / wheels.length) * 100 : 0,
    wheels: wheels.map((w, i) => ({
      id: w.id,
      status: w.status,
      ...summaries[i],
    })),
  });
}

export async function getMonthly(req: AuthRequest, res: Response) {
  const trades = await prisma.trade.findMany({
    where: {
      account: { userId: req.userId },
      tradeType: { in: ['SELL_PUT', 'SELL_CALL', 'DIVIDEND'] },
    },
    orderBy: { openDate: 'asc' },
  });

  const byMonth: Record<
    string,
    { cspPremium: number; ccPremium: number; dividends: number; total: number }
  > = {};

  for (const t of trades) {
    const key = `${t.openDate.getFullYear()}-${String(t.openDate.getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth[key]) {
      byMonth[key] = { cspPremium: 0, ccPremium: 0, dividends: 0, total: 0 };
    }
    const amount = toNumber(t.premium) * t.contracts * (t.tradeType === 'DIVIDEND' ? 1 : t.multiplier);
    if (t.tradeType === 'SELL_PUT') byMonth[key].cspPremium += amount;
    else if (t.tradeType === 'SELL_CALL') byMonth[key].ccPremium += amount;
    else if (t.tradeType === 'DIVIDEND') byMonth[key].dividends += amount;
    byMonth[key].total += amount;
  }

  const data = Object.entries(byMonth)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-24)
    .map(([month, values]) => ({ month, ...values }));

  res.json(data);
}

export async function getHeatmap(req: AuthRequest, res: Response) {
  const trades = await prisma.trade.findMany({
    where: {
      account: { userId: req.userId },
      closeDate: { not: null },
    },
  });

  const byDay: Record<string, number> = {};
  for (const t of trades) {
    const key = t.closeDate!.toISOString().slice(0, 10);
    const pnl = toNumber(t.premium) * t.contracts * t.multiplier;
    byDay[key] = (byDay[key] ?? 0) + pnl;
  }

  res.json(
    Object.entries(byDay).map(([date, pnl]) => ({ date, pnl }))
  );
}

export async function getCapitalUtilization(req: AuthRequest, res: Response) {
  const wheels = await prisma.wheel.findMany({
    where: { account: { userId: req.userId }, status: 'ACTIVE' },
    include: { trades: true },
  });

  let cspCash = 0;
  let sharesHeld = 0;

  for (const w of wheels) {
    const m = computeWheelMetrics(w, w.trades);
    if (m.currentPhase === 'CSP') cspCash += m.capitalAtRisk;
    else if (m.currentPhase === 'HOLDING' || m.currentPhase === 'CC') {
      sharesHeld += m.capitalAtRisk;
    }
  }

  res.json({
    cspCash,
    sharesHeld,
    idleCash: 0,
    total: cspCash + sharesHeld,
  });
}

export async function getPortfolioRisk(req: AuthRequest, res: Response) {
  const wheels = await prisma.wheel.findMany({
    where: { account: { userId: req.userId }, status: 'ACTIVE' },
    include: { trades: true, underlying: true },
  });

  let totalCapital = 0;
  const byTicker = new Map<string, { capital: number; wheels: number; sector: string | null }>();
  const bySector = new Map<string, number>();

  for (const w of wheels) {
    const m = computeWheelMetrics(w, w.trades);
    const capital = m.capitalAtRisk;
    if (capital <= 0) continue;

    totalCapital += capital;
    const ticker = w.underlying.ticker;
    const sector = w.underlying.sector ?? 'Unknown';
    const existing = byTicker.get(ticker) ?? { capital: 0, wheels: 0, sector };
    byTicker.set(ticker, {
      capital: existing.capital + capital,
      wheels: existing.wheels + 1,
      sector,
    });
    bySector.set(sector, (bySector.get(sector) ?? 0) + capital);
  }

  const openTrades = await prisma.trade.findMany({
    where: {
      account: { userId: req.userId },
      closeDate: null,
      expiry: { not: null },
    },
  });
  const now = Date.now();
  let exp7 = 0;
  let exp21 = 0;
  for (const t of openTrades) {
    const dte = Math.ceil((t.expiry!.getTime() - now) / 86400000);
    if (dte <= 7) exp7++;
    if (dte <= 21) exp21++;
  }

  const tickerBreakdown = [...byTicker.entries()]
    .map(([ticker, v]) => ({
      ticker,
      sector: v.sector,
      capital: v.capital,
      wheels: v.wheels,
      pct: totalCapital > 0 ? (v.capital / totalCapital) * 100 : 0,
    }))
    .sort((a, b) => b.capital - a.capital);

  const sectorBreakdown = [...bySector.entries()]
    .map(([sector, capital]) => ({
      sector,
      capital,
      pct: totalCapital > 0 ? (capital / totalCapital) * 100 : 0,
    }))
    .sort((a, b) => b.capital - a.capital);

  res.json({
    totalCapitalAtRisk: totalCapital,
    openOptionLegs: openTrades.length,
    expirationsWithin7Days: exp7,
    expirationsWithin21Days: exp21,
    largestTickerPct: tickerBreakdown[0]?.pct ?? 0,
    largestTicker: tickerBreakdown[0]?.ticker ?? null,
    byTicker: tickerBreakdown,
    bySector: sectorBreakdown,
  });
}

export async function getScorecards(req: AuthRequest, res: Response) {
  const wheels = await prisma.wheel.findMany({
    where: { account: { userId: req.userId } },
    include: { trades: true, underlying: true },
  });

  const byTicker = new Map<
    string,
    {
      ticker: string;
      sector: string | null;
      wheels: (typeof wheels)[number][];
    }
  >();

  for (const w of wheels) {
    const ticker = w.underlying.ticker;
    const group = byTicker.get(ticker) ?? {
      ticker,
      sector: w.underlying.sector,
      wheels: [],
    };
    group.wheels.push(w);
    byTicker.set(ticker, group);
  }

  const scorecards = [...byTicker.values()].map((group) => {
    const metrics = group.wheels.map((w) => computeWheelMetrics(w, w.trades));
    const totalPremium = metrics.reduce((s, m) => s + m.totalPremiumCollected, 0);
    const returns = metrics.map((m) => m.annualizedReturn);
    const completed = group.wheels.filter((w) => w.status === 'COMPLETED').length;
    const assignments = group.wheels.filter((w) =>
      w.trades.some((t) => t.closeReason === 'ASSIGNED')
    ).length;

    const cycleDays: number[] = [];
    for (const w of group.wheels) {
      if (w.trades.length === 0) continue;
      const start = w.startDate.getTime();
      const end = w.endDate?.getTime() ?? Date.now();
      cycleDays.push(Math.max(1, Math.ceil((end - start) / 86400000)));
    }

    return {
      ticker: group.ticker,
      sector: group.sector,
      totalWheels: group.wheels.length,
      activeWheels: group.wheels.filter((w) => w.status === 'ACTIVE').length,
      completedWheels: completed,
      totalPremiumCollected: totalPremium,
      avgPremiumPerWheel: group.wheels.length > 0 ? totalPremium / group.wheels.length : 0,
      avgAnnualizedReturn:
        returns.length > 0 ? returns.reduce((a, b) => a + b, 0) / returns.length : 0,
      assignmentRate: group.wheels.length > 0 ? (assignments / group.wheels.length) * 100 : 0,
      avgCycleDays:
        cycleDays.length > 0 ? cycleDays.reduce((a, b) => a + b, 0) / cycleDays.length : null,
    };
  });

  scorecards.sort((a, b) => b.totalPremiumCollected - a.totalPremiumCollected);
  res.json(scorecards);
}

export async function getCapitalAllocator(req: AuthRequest, res: Response) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.userId },
    select: { settings: true },
  });
  const settings = user.settings as {
    targetDelta?: number;
    preferredDteMin?: number;
    preferredDteMax?: number;
    marketDataBroker?: string;
  };

  const delta = settings.targetDelta ?? 0.3;
  const prefs = {
    deltaMin: Math.max(0.05, delta - 0.15),
    deltaMax: Math.min(0.5, delta + 0.15),
    dteMin: settings.preferredDteMin ?? 30,
    dteMax: settings.preferredDteMax ?? 45,
  };

  const tickersParam = typeof req.query.tickers === 'string' ? req.query.tickers : '';
  const tickers = tickersParam
    ? tickersParam.split(',').map((t) => t.trim().toUpperCase()).filter(Boolean)
    : await tickersForUser(req.userId!);

  const maxResults = Math.min(50, Math.max(1, Number(req.query.maxResults) || 20));
  const broker = settings.marketDataBroker;
  const ranked = await rankCspCandidates(tickers.slice(0, 15), prefs, broker);
  res.json({ prefs, candidates: ranked.slice(0, maxResults) });
}

export async function getExpirations(req: AuthRequest, res: Response) {
  const trades = await prisma.trade.findMany({
    where: {
      account: { userId: req.userId },
      closeDate: null,
      expiry: { not: null },
    },
    include: { wheel: { include: { underlying: true } } },
    orderBy: { expiry: 'asc' },
  });

  const now = Date.now();
  res.json(
    trades.map((t) => {
      const dte = Math.ceil((t.expiry!.getTime() - now) / 86400000);
      return {
        id: t.id,
        ticker: t.ticker,
        tradeType: t.tradeType,
        strike: toNumber(t.strike),
        expiry: t.expiry,
        dte,
        urgency: dte <= 7 ? 'red' : dte <= 21 ? 'yellow' : 'green',
        wheelId: t.wheelId,
      };
    })
  );
}
