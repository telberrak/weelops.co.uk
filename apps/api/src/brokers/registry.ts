import type { MarketDataBrokerType } from '@wheeldesk/shared';
import { ibkrProvider } from './ibkr/ibkrProvider';
import { schwabProvider } from './schwab/schwabProvider';
import { stubProvider } from './stub/stubProvider';
import { tastytradeProvider } from './tastytrade/tastytradeProvider';
import type { MarketDataProvider } from './types';
import { BrokerApiError } from './types';

const providers: Record<MarketDataBrokerType, MarketDataProvider> = {
  IBKR: ibkrProvider,
  STUB: stubProvider,
  TASTYTRADE: tastytradeProvider,
  SCHWAB: schwabProvider,
};

export function resolveMarketDataBroker(
  override?: string | null
): MarketDataBrokerType {
  const raw = (override ?? process.env.MARKET_DATA_BROKER ?? 'IBKR').toUpperCase();
  if (raw in providers) {
    return raw as MarketDataBrokerType;
  }
  throw new BrokerApiError(
    `Unknown market data broker "${raw}". Supported: ${Object.keys(providers).join(', ')}`,
    'IBKR'
  );
}

export function getMarketDataProvider(override?: string | null): MarketDataProvider {
  const id = resolveMarketDataBroker(override);
  return providers[id];
}

export function listMarketDataBrokers(): MarketDataBrokerType[] {
  return Object.keys(providers) as MarketDataBrokerType[];
}

/** Additional brokers may be added without changing this list */
export const PLANNED_BROKERS = [] as const;
