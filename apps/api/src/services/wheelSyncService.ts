import type { Prisma, Trade } from '@prisma/client';
import { computeTotalPremium, detectPhase } from '../utils/wheelCalculations';
import { decimal } from '../lib/decimal';

type TradeLike = Pick<
  Trade,
  'tradeType' | 'contracts' | 'multiplier' | 'closeDate' | 'closeReason' | 'openDate' | 'rollToTradeId'
>;

export function computeSharesAssigned(trades: TradeLike[]): number {
  const stockBuys = trades.filter((t) => t.tradeType === 'BUY_STOCK');
  const stockSells = trades.filter((t) => t.tradeType === 'SELL_STOCK');
  const fromStock =
    stockBuys.reduce((s, t) => s + t.contracts * t.multiplier, 0) -
    stockSells.reduce((s, t) => s + t.contracts * t.multiplier, 0);

  if (fromStock > 0) return fromStock;

  const assignedPut = trades.find(
    (t) => t.tradeType === 'SELL_PUT' && t.closeReason === 'ASSIGNED'
  );
  if (assignedPut) return assignedPut.contracts * assignedPut.multiplier;

  return 0;
}

export async function syncWheelFromTrades(
  wheelId: string,
  tx: Prisma.TransactionClient
): Promise<void> {
  const wheel = await tx.wheel.findUnique({ where: { id: wheelId } });
  if (!wheel) return;

  const trades = await tx.trade.findMany({ where: { wheelId } });
  const totalPremium = computeTotalPremium(trades);
  const phase = detectPhase(trades);
  const sharesAssigned = computeSharesAssigned(trades);

  const data: Prisma.WheelUpdateInput = {
    totalPremiumCollected: decimal(totalPremium),
    sharesAssigned,
  };

  if (phase === 'COMPLETED' && wheel.status === 'ACTIVE') {
    data.status = 'COMPLETED';
    data.endDate = wheel.endDate ?? new Date();
  } else if (phase !== 'COMPLETED' && wheel.status === 'COMPLETED') {
    data.status = 'ACTIVE';
    data.endDate = null;
  }

  await tx.wheel.update({ where: { id: wheelId }, data });
}
