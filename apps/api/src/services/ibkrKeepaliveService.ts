import { ibkrTickle } from '../brokers/ibkr/ibkrClient';

export function startIbkrKeepalive(): void {
  if ((process.env.MARKET_DATA_BROKER ?? 'IBKR').toUpperCase() !== 'IBKR') return;

  const intervalMs = Number(process.env.IBKR_KEEPALIVE_INTERVAL_MS ?? 60_000);
  if (intervalMs <= 0) return;

  const tickle = () => {
    ibkrTickle().catch(() => {
      /* Gateway offline — ignore until next interval */
    });
  };

  tickle();
  setInterval(tickle, intervalMs);
  console.log(`[ibkr] Session keepalive started (every ${intervalMs / 1000}s)`);
}
