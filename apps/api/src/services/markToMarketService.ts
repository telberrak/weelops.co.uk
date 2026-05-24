import { getOptionsChain, getQuote } from './marketDataService';

function expiryKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function findOptionMark(
  ticker: string,
  optionType: 'PUT' | 'CALL',
  strike: number,
  expiry: Date,
  broker?: string
): Promise<number | null> {
  try {
    const chain = await getOptionsChain(ticker, broker, {
      strikeWindow: 50,
      maxContracts: 150,
    });
    const legs = optionType === 'PUT' ? chain.puts : chain.calls;
    const key = expiryKey(expiry);
    const match = legs.find(
      (leg) => Math.abs(leg.strike - strike) < 0.02 && leg.expiry?.slice(0, 10) === key
    );
    return match?.mid ?? null;
  } catch {
    return null;
  }
}

export interface MarkedPositionInput {
  id: string;
  ticker: string;
  tradeType: string;
  strike: number;
  expiry: Date | null;
  premium: number;
  contracts: number;
  multiplier: number;
}

export interface MarkedPosition extends MarkedPositionInput {
  mark: number;
  currentPrice: number;
  unrealizedPl: number;
  dte: number | null;
}

export async function markOpenPositions(
  trades: MarkedPositionInput[],
  broker?: string
): Promise<MarkedPosition[]> {
  const chainCache = new Map<string, Awaited<ReturnType<typeof getOptionsChain>>>();
  const quoteCache = new Map<string, number>();

  async function chainFor(ticker: string) {
    if (!chainCache.has(ticker)) {
      chainCache.set(
        ticker,
        await getOptionsChain(ticker, broker, { strikeWindow: 50, maxContracts: 150 })
      );
    }
    return chainCache.get(ticker)!;
  }

  async function priceFor(ticker: string) {
    if (!quoteCache.has(ticker)) {
      try {
        const q = await getQuote(ticker, broker);
        quoteCache.set(ticker, q.price);
      } catch {
        quoteCache.set(ticker, 0);
      }
    }
    return quoteCache.get(ticker)!;
  }

  const now = Date.now();
  const results: MarkedPosition[] = [];

  for (const t of trades) {
    const premium = t.premium;
    let mark = premium;
    const currentPrice = await priceFor(t.ticker);

    if (t.expiry && t.strike > 0) {
      const optionType =
        t.tradeType === 'SELL_PUT' || t.tradeType === 'BUY_PUT' ? 'PUT' : 'CALL';
      try {
        const chain = await chainFor(t.ticker);
        const legs = optionType === 'PUT' ? chain.puts : chain.calls;
        const key = expiryKey(t.expiry);
        const match = legs.find(
          (leg) => Math.abs(leg.strike - t.strike) < 0.02 && leg.expiry?.slice(0, 10) === key
        );
        if (match?.mid != null) mark = match.mid;
      } catch {
        /* keep entry premium */
      }
    }

    const isShort = t.tradeType.startsWith('SELL');
    const unrealizedPl = isShort
      ? (premium - mark) * t.contracts * t.multiplier
      : (mark - premium) * t.contracts * t.multiplier;

    const dte = t.expiry ? Math.max(0, Math.ceil((t.expiry.getTime() - now) / 86400000)) : null;

    results.push({
      ...t,
      mark,
      currentPrice,
      unrealizedPl,
      dte,
    });
  }

  return results;
}
