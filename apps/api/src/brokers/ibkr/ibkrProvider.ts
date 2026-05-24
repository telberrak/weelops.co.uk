import type {
  BrokerStatus,
  NormalizedIvRank,
  NormalizedOptionLeg,
  NormalizedOptionsChain,
  NormalizedQuote,
} from '@wheeldesk/shared';
import type { MarketDataProvider, OptionsChainRequest } from '../types';
import { BrokerApiError } from '../types';
import {
  IBKR_BROKER_ID,
  ibkrAuthStatus,
  ibkrHistoricalBars,
  ibkrSearchSymbol,
  ibkrSecdefInfo,
  ibkrSnapshot,
  ibkrStrikes,
  ibkrTickle,
  parseSnapshotField,
  pickUnderlyingContract,
} from './ibkrClient';

function daysToExpiry(expiry: string): number {
  const d = new Date(
    expiry.length === 8
      ? `${expiry.slice(0, 4)}-${expiry.slice(4, 6)}-${expiry.slice(6, 8)}`
      : expiry
  );
  return Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86400000));
}

function formatExpiry(maturityDate: string): string {
  if (maturityDate.length === 8) {
    return `${maturityDate.slice(0, 4)}-${maturityDate.slice(4, 6)}-${maturityDate.slice(6, 8)}`;
  }
  return maturityDate;
}

async function resolveUnderlying(ticker: string) {
  const search = await ibkrSearchSymbol(ticker);
  return pickUnderlyingContract(search, ticker);
}

export const ibkrProvider: MarketDataProvider = {
  id: IBKR_BROKER_ID,

  async getStatus(): Promise<BrokerStatus> {
    try {
      await ibkrTickle();
      const auth = await ibkrAuthStatus();
      return {
        broker: 'IBKR',
        connected: true,
        authenticated: Boolean(auth.authenticated),
        message: auth.authenticated
          ? 'Connected to IBKR Client Portal'
          : 'IBKR gateway running — log in via Client Portal',
      };
    } catch (e) {
      return {
        broker: 'IBKR',
        connected: false,
        authenticated: false,
        message: e instanceof Error ? e.message : 'IBKR unavailable',
      };
    }
  },

  async getQuote(ticker: string): Promise<NormalizedQuote> {
    const symbol = ticker.toUpperCase();
    const { conid } = await resolveUnderlying(symbol);
    const [row] = await ibkrSnapshot([conid]);
    if (!row) {
      throw new BrokerApiError(`No market data for ${symbol}`, 'IBKR');
    }

    const price = parseSnapshotField(row, '31') || parseSnapshotField(row, '7635');
    const bid = parseSnapshotField(row, '84');
    const ask = parseSnapshotField(row, '86');

    return {
      ticker: symbol,
      price,
      change: 0,
      changePercent: 0,
      volume: parseSnapshotField(row, '87'),
      bid,
      ask,
      fiftyTwoWeekHigh: parseSnapshotField(row, '7294'),
      fiftyTwoWeekLow: parseSnapshotField(row, '7295'),
      broker: 'IBKR',
    };
  },

  async getOptionsChain(
    ticker: string,
    opts: OptionsChainRequest = {}
  ): Promise<NormalizedOptionsChain> {
    const symbol = ticker.toUpperCase();
    const { conid, months } = await resolveUnderlying(symbol);
    const quote = await this.getQuote(symbol);
    const strikeWindow = opts.strikeWindow ?? 30;
    const maxContracts = opts.maxContracts ?? 40;

    const targetMonths = (opts.months?.length ? opts.months : months.slice(0, 3)).filter(Boolean);
    if (targetMonths.length === 0) {
      throw new BrokerApiError(`No option months available for ${symbol}`, 'IBKR');
    }

    const puts: NormalizedOptionLeg[] = [];
    const calls: NormalizedOptionLeg[] = [];
    const expirations = new Set<string>();
    const strikes = new Set<number>();

    for (const month of targetMonths) {
      const strikeData = await ibkrStrikes(conid, month);
      const putStrikes = (strikeData.put ?? []).filter(
        (s) => s >= quote.price - strikeWindow && s <= quote.price + strikeWindow
      );

      for (const strike of putStrikes) {
        if (puts.length + calls.length >= maxContracts) break;
        strikes.add(strike);

        const [putInfos, callInfos] = await Promise.all([
          ibkrSecdefInfo(conid, month, strike, 'P'),
          ibkrSecdefInfo(conid, month, strike, 'C'),
        ]);

        for (const info of putInfos.slice(0, 1)) {
          expirations.add(formatExpiry(info.maturityDate));
          puts.push({
            conid: info.conid,
            strike: info.strike,
            expiry: formatExpiry(info.maturityDate),
            right: 'P',
            bid: 0,
            ask: 0,
            mid: 0,
            delta: 0,
            theta: 0,
            impliedVolatility: 0,
            dte: daysToExpiry(info.maturityDate),
          });
        }
        for (const info of callInfos.slice(0, 1)) {
          calls.push({
            conid: info.conid,
            strike: info.strike,
            expiry: formatExpiry(info.maturityDate),
            right: 'C',
            bid: 0,
            ask: 0,
            mid: 0,
            delta: 0,
            theta: 0,
            impliedVolatility: 0,
            dte: daysToExpiry(info.maturityDate),
          });
        }
      }
    }

    const allLegs = [...puts, ...calls];
    const conids = allLegs.map((l) => l.conid).filter(Boolean) as number[];

    for (let i = 0; i < conids.length; i += 50) {
      const batch = conids.slice(i, i + 50);
      const snapshots = await ibkrSnapshot(batch);
      const byConid = new Map(snapshots.map((s) => [s.conid, s]));

      for (const leg of allLegs) {
        if (!leg.conid) continue;
        const row = byConid.get(leg.conid);
        if (!row) continue;
        leg.bid = parseSnapshotField(row, '84');
        leg.ask = parseSnapshotField(row, '86');
        leg.mid =
          leg.bid && leg.ask
            ? (leg.bid + leg.ask) / 2
            : parseSnapshotField(row, '7635') || parseSnapshotField(row, '31');
        leg.delta = Math.abs(parseSnapshotField(row, '7308'));
        leg.theta = parseSnapshotField(row, '7310');
        leg.impliedVolatility = parseSnapshotField(row, '7633') / 100;
      }
    }

    return {
      ticker: symbol,
      underlyingConid: conid,
      expirations: [...expirations].sort(),
      strikes: [...strikes].sort((a, b) => a - b),
      puts,
      calls,
      broker: 'IBKR',
    };
  },

  async getIvRank(ticker: string): Promise<NormalizedIvRank> {
    const symbol = ticker.toUpperCase();
    const { conid } = await resolveUnderlying(symbol);
    const [underlying] = await ibkrSnapshot([conid]);
    const currentIv = underlying ? parseSnapshotField(underlying, '7283') / 100 : 0;

    const bars = await ibkrHistoricalBars(conid, '1y', '1d');
    const closes = bars.map((b) => b.c ?? b.close ?? 0).filter((c) => c > 0);
    const returns: number[] = [];
    for (let i = 1; i < closes.length; i++) {
      returns.push(Math.log(closes[i]! / closes[i - 1]!));
    }

    const historicalIvs: number[] = [];
    for (let window = 20; window <= returns.length; window += 5) {
      const slice = returns.slice(window - 20, window);
      const iv =
        Math.sqrt(slice.reduce((s, r) => s + r * r, 0) / slice.length) *
        Math.sqrt(252);
      historicalIvs.push(iv);
    }

    const histCurrent =
      returns.length > 0
        ? Math.sqrt(
            returns.slice(-20).reduce((s, r) => s + r * r, 0) / Math.min(20, returns.length)
          ) * Math.sqrt(252)
        : currentIv;

    const iv = currentIv || histCurrent;
    const minIv = Math.min(...historicalIvs, iv);
    const maxIv = Math.max(...historicalIvs, iv);
    const ivRank = maxIv === minIv ? 50 : ((iv - minIv) / (maxIv - minIv)) * 100;

    return {
      ticker: symbol,
      currentIv: Math.round(iv * 10000) / 100,
      ivRank: Math.round(ivRank * 100) / 100,
      ivPercentile: Math.round(ivRank * 100) / 100,
      broker: 'IBKR',
    };
  },
};
