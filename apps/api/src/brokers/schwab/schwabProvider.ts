import type {
  BrokerStatus,
  NormalizedIvRank,
  NormalizedOptionsChain,
  NormalizedQuote,
} from '@wheeldesk/shared';
import type { MarketDataProvider } from '../types';
import { BrokerApiError } from '../types';

/** Placeholder until Schwab OAuth market-data integration is implemented. */
export const schwabProvider: MarketDataProvider = {
  id: 'SCHWAB',

  async getStatus(): Promise<BrokerStatus> {
    return {
      broker: 'SCHWAB',
      connected: false,
      authenticated: false,
      message:
        'Connect Schwab in Settings → Broker connections, or set MARKET_DATA_BROKER=IBKR.',
    };
  },

  async getQuote(ticker: string): Promise<NormalizedQuote> {
    throw new BrokerApiError(
      `Schwab provider cannot fetch quotes for ${ticker} yet. Set MARKET_DATA_BROKER=IBKR.`,
      'SCHWAB'
    );
  },

  async getOptionsChain(ticker: string): Promise<NormalizedOptionsChain> {
    throw new BrokerApiError(
      `Schwab provider cannot fetch options for ${ticker} yet. Set MARKET_DATA_BROKER=IBKR.`,
      'SCHWAB'
    );
  },

  async getIvRank(ticker: string): Promise<NormalizedIvRank> {
    throw new BrokerApiError(
      `Schwab provider cannot compute IV rank for ${ticker} yet. Set MARKET_DATA_BROKER=IBKR.`,
      'SCHWAB'
    );
  },
};
