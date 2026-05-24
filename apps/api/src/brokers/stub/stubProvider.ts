import type {
  BrokerStatus,
  NormalizedIvRank,
  NormalizedOptionsChain,
  NormalizedQuote,
} from '@wheeldesk/shared';
import type { MarketDataProvider } from '../types';
import { BrokerApiError } from '../types';

export const stubProvider: MarketDataProvider = {
  id: 'STUB',

  async getStatus(): Promise<BrokerStatus> {
    return {
      broker: 'STUB',
      connected: true,
      authenticated: true,
      message: 'Stub broker — no live market data',
    };
  },

  async getQuote(ticker: string): Promise<NormalizedQuote> {
    throw new BrokerApiError(
      `Stub broker cannot fetch quotes for ${ticker}. Set MARKET_DATA_BROKER=IBKR and connect IB Gateway.`,
      'STUB'
    );
  },

  async getOptionsChain(ticker: string): Promise<NormalizedOptionsChain> {
    throw new BrokerApiError(
      `Stub broker cannot fetch options for ${ticker}. Set MARKET_DATA_BROKER=IBKR and connect IB Gateway.`,
      'STUB'
    );
  },

  async getIvRank(ticker: string): Promise<NormalizedIvRank> {
    throw new BrokerApiError(
      `Stub broker cannot compute IV rank for ${ticker}. Set MARKET_DATA_BROKER=IBKR and connect IB Gateway.`,
      'STUB'
    );
  },
};
