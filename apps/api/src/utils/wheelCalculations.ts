import type { Trade, Wheel } from '@prisma/client';
import type { WheelPhaseType } from '@wheeldesk/shared';
import { toNumber } from '../lib/decimal';

type TradeLike = Pick<
  Trade,
  | 'tradeType'
  | 'premium'
  | 'contracts'
  | 'multiplier'
  | 'closeDate'
  | 'closeReason'
  | 'openDate'
  | 'rollToTradeId'
> & {
  strike?: Trade['strike'] | number | null;
};

export function computeTotalPremium(trades: TradeLike[]): number {
  return trades.reduce((sum, t) => {
    const amount = toNumber(t.premium) * t.contracts * t.multiplier;
    return sum + amount;
  }, 0);
}

export function detectPhase(trades: TradeLike[]): WheelPhaseType {
  const sorted = [...trades].sort(
    (a, b) => new Date(b.openDate).getTime() - new Date(a.openDate).getTime()
  );

  const hasAssignment = trades.some(
    (t) => t.tradeType === 'BUY_STOCK' || t.closeReason === 'ASSIGNED'
  );
  const sharesCalledAway = trades.some(
    (t) =>
      t.tradeType === 'SELL_STOCK' &&
      (t.closeReason === 'CALLED_AWAY' || t.closeReason === 'ASSIGNED')
  );

  if (sharesCalledAway && !sorted.some((t) => !t.closeDate && t.tradeType === 'SELL_PUT')) {
    return 'COMPLETED';
  }

  const openSellCall = sorted.find(
    (t) => t.tradeType === 'SELL_CALL' && !t.closeDate
  );
  if (openSellCall) return 'CC';

  if (hasAssignment) {
    const openSellPut = sorted.find(
      (t) => t.tradeType === 'SELL_PUT' && !t.closeDate
    );
    if (!openSellPut) return 'HOLDING';
  }

  const openSellPut = sorted.find(
    (t) => t.tradeType === 'SELL_PUT' && !t.closeDate
  );
  if (openSellPut) return 'CSP';

  if (hasAssignment) return 'HOLDING';

  return 'COMPLETED';
}

export function computeEffectiveCostBasis(trades: TradeLike[]): number {
  const puts = trades.filter(
    (t) =>
      t.tradeType === 'SELL_PUT' ||
      t.tradeType === 'BUY_PUT' ||
      t.closeReason === 'ASSIGNED'
  );
  const calls = trades.filter(
    (t) => t.tradeType === 'SELL_CALL' || t.tradeType === 'BUY_CALL'
  );
  const stock = trades.filter((t) => t.tradeType === 'BUY_STOCK');

  let assignmentStrike = 0;
  const assignedPut = puts.find(
    (t) => t.closeReason === 'ASSIGNED' || stock.length > 0
  );
  if (assignedPut?.strike) {
    assignmentStrike = toNumber(assignedPut.strike);
  } else if (stock.length > 0) {
    const totalCost = stock.reduce(
      (s, t) => s + toNumber(t.premium) * t.contracts * t.multiplier,
      0
    );
    const shares = stock.reduce((s, t) => s + t.contracts * t.multiplier, 0);
    assignmentStrike = shares > 0 ? Math.abs(totalCost / shares) : 0;
  } else {
    const latestPut = puts.find((t) => t.strike);
    assignmentStrike = latestPut ? toNumber(latestPut.strike) : 0;
  }

  const putPremium = puts.reduce(
    (s, t) => s + toNumber(t.premium) * t.contracts,
    0
  );
  const callPremium = calls.reduce(
    (s, t) => s + toNumber(t.premium) * t.contracts,
    0
  );

  if (assignmentStrike === 0) return 0;
  return assignmentStrike - putPremium - callPremium;
}

export function computeCapitalAtRisk(
  trades: TradeLike[],
  phase: WheelPhaseType
): number {
  const openPut = trades.find(
    (t) => t.tradeType === 'SELL_PUT' && !t.closeDate && t.strike
  );
  if (phase === 'CSP' && openPut) {
    return toNumber(openPut.strike!) * openPut.contracts * openPut.multiplier;
  }

  const stock = trades.filter((t) => t.tradeType === 'BUY_STOCK');
  const sold = trades.filter((t) => t.tradeType === 'SELL_STOCK');
  const netShares =
    stock.reduce((s, t) => s + t.contracts * t.multiplier, 0) -
    sold.reduce((s, t) => s + t.contracts * t.multiplier, 0);

  if (netShares > 0) {
    const basis = computeEffectiveCostBasis(trades);
    return basis > 0 ? basis * netShares : netShares * 100;
  }

  const latest = trades.find((t) => t.strike);
  if (latest?.strike) {
    return toNumber(latest.strike) * latest.contracts * latest.multiplier;
  }
  return 0;
}

export function computeAnnualizedReturn(
  totalPremium: number,
  capitalAtRisk: number,
  startDate: Date,
  endDate?: Date | null
): number {
  if (capitalAtRisk <= 0) return 0;
  const end = endDate ?? new Date();
  const daysActive = Math.max(
    1,
    Math.ceil((end.getTime() - new Date(startDate).getTime()) / 86400000)
  );
  return (totalPremium / capitalAtRisk) * (365 / daysActive) * 100;
}

export function isTradeWin(trade: TradeLike, allTrades: TradeLike[]): boolean {
  const premium = toNumber(trade.premium);
  const totalCredit = premium * trade.contracts;

  if (trade.closeReason === 'EXPIRED' && premium > 0) return true;

  if (trade.closeReason === 'BOUGHT_TO_CLOSE' && premium > 0) {
    const closing = allTrades.find(
      (t) =>
        t.tradeType.includes('BUY') &&
        t.openDate >= trade.openDate &&
        Math.abs(toNumber(t.premium)) < Math.abs(premium) * 0.5
    );
    if (closing) return true;
  }

  if (trade.closeReason === 'ASSIGNED' && trade.tradeType === 'SELL_PUT') {
    return false;
  }

  return false;
}

export function computeWheelMetrics(
  wheel: Pick<Wheel, 'startDate' | 'endDate' | 'totalPremiumCollected'>,
  trades: TradeLike[]
) {
  const totalPremium = computeTotalPremium(trades);
  const phase = detectPhase(trades);
  const effectiveCostBasis = computeEffectiveCostBasis(trades);
  const capitalAtRisk = computeCapitalAtRisk(trades, phase);
  const annualizedReturn = computeAnnualizedReturn(
    totalPremium,
    capitalAtRisk,
    wheel.startDate,
    wheel.endDate
  );
  const end = wheel.endDate ?? new Date();
  const daysActive = Math.max(
    1,
    Math.ceil((end.getTime() - wheel.startDate.getTime()) / 86400000)
  );

  const closedTrades = trades.filter((t) => t.closeDate);
  const wins = closedTrades.filter((t) => isTradeWin(t, trades)).length;
  const winRate =
    closedTrades.length > 0 ? (wins / closedTrades.length) * 100 : 0;

  return {
    totalPremiumCollected: totalPremium,
    effectiveCostBasis,
    annualizedReturn,
    daysActive,
    currentPhase: phase,
    capitalAtRisk,
    winRate,
    realizedPnl: totalPremium,
  };
}

export function computeDte(expiry: Date | null | undefined): number | null {
  if (!expiry) return null;
  const diff = new Date(expiry).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86400000));
}
