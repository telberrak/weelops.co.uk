import type {
  BrokerStatus,
  NormalizedIvRank,
  NormalizedOptionsChain,
  NormalizedQuote,
} from '@wheeldesk/shared';
import type { MarketDataProvider } from '../types';
import { BrokerApiError } from '../types';

/** Placeholder until Tastytrade OAuth market-data integration is implemented. */
export const tastytradeProvider: MarketDataProvider = {
  id: 'TASTYTRADE',

  async getStatus(): Promise<BrokerStatus> {
    return {
      broker: 'TASTYTRADE',
      connected: false,
      authenticated: false,
      message:
        'Connect Tastytrade in Settings → Broker connections, or set MARKET_DATA_BROKER=IBKR.',
    };
  },

  async getQuote(ticker: string): Promise<NormalizedQuote> {
    throw new BrokerApiError(
      `Tastytrade provider cannot fetch quotes for ${ticker} yet. Set MARKET_DATA_BROKER=IBKR.`,
      'TASTYTRADE'
    );
  },

  async getOptionsChain(ticker: string): Promise<NormalizedOptionsChain> {
    throw new BrokerApiError(
      `Tastytrade provider cannot fetch options for ${ticker} yet. Set MARKET_DATA_BROKER=IBKR.`,
      'TASTYTRADE'
    );
  },

  async getIvRank(ticker: string): Promise<NormalizedIvRank> {
    throw new BrokerApiError(
      `Tastytrade provider cannot compute IV rank for ${ticker} yet. Set MARKET_DATA_BROKER=IBKR.`,
      'TASTYTRADE'
    );
  },
};
