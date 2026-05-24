import { prisma } from '../lib/prisma';
import * as market from './marketDataService';

export interface AllocatorPrefs {
  deltaMin: number;
  deltaMax: number;
  dteMin: number;
  dteMax: number;
}

export async function rankCspCandidates(
  tickers: string[],
  prefs: AllocatorPrefs,
  broker?: string
) {
  const ranked: Array<{
    ticker: string;
    strike: number;
    mid: number;
    delta: number;
    dte: number;
    annualizedYield: number;
    distancePct: number;
    currentPrice: number;
    expiry: string;
  }> = [];

  for (const ticker of tickers) {
    try {
      const [chain, quote] = await Promise.all([
        market.getOptionsChain(ticker, broker, { strikeWindow: 30, maxContracts: 80 }),
        market.getQuote(ticker, broker),
      ]);
      const currentPrice = quote.price;

      let best: (typeof ranked)[0] | null = null;
      for (const p of chain.puts) {
        const annualizedYield =
          p.strike > 0 && p.dte > 0 ? ((p.mid / p.strike) * (365 / p.dte)) * 100 : 0;
        if (
          p.delta < prefs.deltaMin ||
          p.delta > prefs.deltaMax ||
          p.dte < prefs.dteMin ||
          p.dte > prefs.dteMax
        ) {
          continue;
        }
        if (!best || annualizedYield > best.annualizedYield) {
          best = {
            ticker,
            strike: p.strike,
            mid: p.mid,
            delta: p.delta,
            dte: p.dte,
            annualizedYield,
            distancePct:
              currentPrice > 0 ? ((currentPrice - p.strike) / currentPrice) * 100 : 0,
            currentPrice,
            expiry: p.expiry,
          };
        }
      }
      if (best) ranked.push(best);
    } catch {
      /* skip unavailable tickers */
    }
  }

  return ranked.sort((a, b) => b.annualizedYield - a.annualizedYield);
}

export async function tickersForUser(userId: string): Promise<string[]> {
  const wheels = await prisma.wheel.findMany({
    where: { account: { userId } },
    include: { underlying: true },
  });
  return [...new Set(wheels.map((w) => w.underlying.ticker))];
}
