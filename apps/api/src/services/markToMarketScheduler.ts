import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { markOpenPositions } from './markToMarketService';

export async function runMarkToMarketRefresh(): Promise<number> {
  const trades = await prisma.trade.findMany({
    where: {
      closeDate: null,
      tradeType: { in: ['SELL_PUT', 'SELL_CALL', 'BUY_PUT', 'BUY_CALL'] },
      expiry: { not: null },
    },
    select: {
      id: true,
      ticker: true,
      tradeType: true,
      strike: true,
      expiry: true,
      premium: true,
      contracts: true,
      multiplier: true,
      account: { select: { user: { select: { settings: true } } } },
    },
    take: 200,
  });

  if (trades.length === 0) return 0;

  const broker =
    (trades[0]?.account.user.settings as { marketDataBroker?: string })?.marketDataBroker ??
    process.env.MARKET_DATA_BROKER;

  const inputs = trades.map((t) => ({
    id: t.id,
    ticker: t.ticker,
    tradeType: t.tradeType,
    strike: t.strike ? Number(t.strike) : 0,
    expiry: t.expiry,
    premium: Number(t.premium),
    contracts: t.contracts,
    multiplier: t.multiplier,
  }));

  await markOpenPositions(inputs, broker);
  logger.info('[mtm] Refreshed marks for open positions', { count: trades.length });
  return trades.length;
}

export function startMarkToMarketScheduler(): void {
  const intervalMs = Number(process.env.MARK_TO_MARKET_INTERVAL_MS ?? 0);
  if (intervalMs <= 0) return;

  const run = () => {
    runMarkToMarketRefresh().catch((err) =>
      logger.error('[mtm] Refresh failed', { error: String(err) })
    );
  };

  run();
  setInterval(run, intervalMs);
  logger.info(`[mtm] Scheduler started (every ${intervalMs / 1000}s)`);
}
