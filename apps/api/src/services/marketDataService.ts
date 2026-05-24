import type {
  MarketDataBrokerType,
  NormalizedIvRank,
  NormalizedOptionsChain,
  NormalizedQuote,
} from '@wheeldesk/shared';
import { getMarketDataProvider } from '../brokers/registry';
import type { OptionsChainRequest } from '../brokers/types';

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const TTL_MS = Number(process.env.MARKET_DATA_CACHE_TTL_MS ?? 15 * 60 * 1000);

function cacheKey(broker: string, kind: string, ticker: string, extra = ''): string {
  return `${broker}:${kind}:${ticker.toUpperCase()}:${extra}`;
}

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry || entry.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCache<T>(key: string, data: T): void {
  cache.set(key, { data, expiresAt: Date.now() + TTL_MS });
}

function providerFor(brokerOverride?: string | null) {
  return getMarketDataProvider(brokerOverride);
}

export async function getBrokerStatus(brokerOverride?: string | null) {
  return providerFor(brokerOverride).getStatus();
}

export async function getQuote(
  ticker: string,
  brokerOverride?: string | null
): Promise<NormalizedQuote> {
  const provider = providerFor(brokerOverride);
  const key = cacheKey(provider.id, 'quote', ticker);
  const cached = getCached<NormalizedQuote>(key);
  if (cached) return cached;
  const result = await provider.getQuote(ticker);
  setCache(key, result);
  return result;
}

export async function getOptionsChain(
  ticker: string,
  brokerOverride?: string | null,
  opts?: OptionsChainRequest
): Promise<NormalizedOptionsChain> {
  const provider = providerFor(brokerOverride);
  const key = cacheKey(provider.id, 'options', ticker, JSON.stringify(opts ?? {}));
  const cached = getCached<NormalizedOptionsChain>(key);
  if (cached) return cached;
  const result = await provider.getOptionsChain(ticker, opts);
  setCache(key, result);
  return result;
}

export async function getIvRank(
  ticker: string,
  brokerOverride?: string | null
): Promise<NormalizedIvRank> {
  const provider = providerFor(brokerOverride);
  const key = cacheKey(provider.id, 'ivrank', ticker);
  const cached = getCached<NormalizedIvRank>(key);
  if (cached) return cached;
  const result = await provider.getIvRank(ticker);
  setCache(key, result);
  return result;
}

export function getActiveBrokerId(brokerOverride?: string | null): MarketDataBrokerType {
  return providerFor(brokerOverride).id;
}
