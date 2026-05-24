export const MarketDataBrokers = ['IBKR', 'STUB', 'TASTYTRADE', 'SCHWAB'] as const;
export type MarketDataBrokerType = (typeof MarketDataBrokers)[number];

export interface NormalizedQuote {
  ticker: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  bid?: number;
  ask?: number;
  fiftyTwoWeekHigh?: number;
  fiftyTwoWeekLow?: number;
  broker: MarketDataBrokerType;
}

export interface NormalizedOptionLeg {
  conid?: number;
  strike: number;
  expiry: string;
  right: 'C' | 'P';
  bid: number;
  ask: number;
  mid: number;
  delta: number;
  theta: number;
  impliedVolatility: number;
  dte: number;
}

export interface NormalizedOptionsChain {
  ticker: string;
  underlyingConid?: number;
  expirations: string[];
  strikes: number[];
  calls: NormalizedOptionLeg[];
  puts: NormalizedOptionLeg[];
  broker: MarketDataBrokerType;
}

export interface NormalizedIvRank {
  ticker: string;
  currentIv: number;
  ivRank: number;
  ivPercentile: number;
  broker: MarketDataBrokerType;
}

export interface BrokerStatus {
  broker: MarketDataBrokerType;
  connected: boolean;
  authenticated: boolean;
  message?: string;
}
