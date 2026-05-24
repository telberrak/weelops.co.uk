import type { MarketDataBrokerType } from '@wheeldesk/shared';
import { BrokerApiError } from '../types';

export interface IbkrSearchResult {
  conid: number;
  companyName?: string;
  symbol: string;
  description?: string;
  sections?: Array<{
    secType?: string;
    months?: string;
    exchange?: string;
  }>;
}

export interface IbkrSnapshotRow {
  conid: number;
  [field: string]: string | number | undefined;
}

export interface IbkrOptionInfo {
  conid: number;
  symbol: string;
  strike: number;
  maturityDate: string;
  right?: string;
}

function getBaseUrl(): string {
  return (process.env.IBKR_CP_BASE_URL ?? 'https://localhost:5000/v1/api').replace(/\/$/, '');
}

function allowInsecureTls(): boolean {
  return process.env.IBKR_TLS_INSECURE !== 'false';
}

export async function ibkrFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = {
    Accept: 'application/json',
    ...(init?.headers ?? {}),
  };

  let response: Response;
  try {
    if (allowInsecureTls()) {
      const prev = process.env.NODE_TLS_REJECT_UNAUTHORIZED;
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
      try {
        response = await fetch(url, { ...init, headers });
      } finally {
        if (prev === undefined) delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
        else process.env.NODE_TLS_REJECT_UNAUTHORIZED = prev;
      }
    } else {
      response = await fetch(url, { ...init, headers });
    }
  } catch {
    throw new BrokerApiError(
      `IBKR Client Portal unreachable at ${getBaseUrl()}. Start IB Gateway / Client Portal and log in.`,
      'IBKR'
    );
  }

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    const message =
      typeof body === 'object' && body && 'error' in body
        ? String((body as { error: string }).error)
        : `IBKR request failed (${response.status})`;
    throw new BrokerApiError(message, 'IBKR', response.status);
  }

  return body as T;
}

export async function ibkrAuthStatus(): Promise<{ authenticated?: boolean; connected?: boolean }> {
  return ibkrFetch('/iserver/auth/status');
}

export async function ibkrTickle(): Promise<unknown> {
  return ibkrFetch('/tickle');
}

export async function ibkrSearchSymbol(symbol: string): Promise<IbkrSearchResult[]> {
  const data = await ibkrFetch<IbkrSearchResult[]>(
    `/iserver/secdef/search?symbol=${encodeURIComponent(symbol.toUpperCase())}`
  );
  return Array.isArray(data) ? data : [];
}

export async function ibkrStrikes(
  conid: number,
  month: string,
  sectype = 'OPT'
): Promise<{ call?: number[]; put?: number[] }> {
  const exchange = process.env.IBKR_DEFAULT_EXCHANGE ?? 'SMART';
  return ibkrFetch(
    `/iserver/secdef/strikes?conid=${conid}&sectype=${sectype}&month=${encodeURIComponent(month)}&exchange=${encodeURIComponent(exchange)}`
  );
}

export async function ibkrSecdefInfo(
  conid: number,
  month: string,
  strike: number,
  right: 'C' | 'P'
): Promise<IbkrOptionInfo[]> {
  const exchange = process.env.IBKR_DEFAULT_EXCHANGE ?? 'SMART';
  const data = await ibkrFetch<IbkrOptionInfo[]>(
    `/iserver/secdef/info?conid=${conid}&sectype=OPT&month=${encodeURIComponent(month)}&strike=${strike}&right=${right}&exchange=${encodeURIComponent(exchange)}`
  );
  return Array.isArray(data) ? data : [];
}

const SNAPSHOT_FIELDS = '31,84,86,87,7283,7294,7295,7308,7310,7633,7635';

export async function ibkrSnapshot(conids: number[]): Promise<IbkrSnapshotRow[]> {
  if (conids.length === 0) return [];
  const query = `/iserver/marketdata/snapshot?conids=${conids.join(',')}&fields=${SNAPSHOT_FIELDS}`;
  await ibkrFetch(query);
  const data = await ibkrFetch<IbkrSnapshotRow[]>(query);
  return Array.isArray(data) ? data : [];
}

export async function ibkrHistoricalBars(
  conid: number,
  period: string,
  bar: string
): Promise<Array<{ c?: number; close?: number }>> {
  const end = Date.now();
  const start = end - 365 * 86400000;
  const data = await ibkrFetch<{ data?: Array<{ c?: number; close?: number }> }>(
    `/iserver/marketdata/history?conid=${conid}&period=${period}&bar=${bar}&startTime=${start}&endTime=${end}`
  );
  return data.data ?? [];
}

export function parseSnapshotField(row: IbkrSnapshotRow, field: string): number {
  const raw = row[field];
  if (raw == null || raw === '') return 0;
  const n = typeof raw === 'number' ? raw : parseFloat(String(raw).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export function pickUnderlyingContract(
  results: IbkrSearchResult[],
  ticker: string
): { conid: number; months: string[] } {
  const preferredExchange = process.env.IBKR_LISTING_EXCHANGE;
  const match =
    (preferredExchange
      ? results.find((r) => r.description === preferredExchange)
      : undefined) ??
    results.find((r) => r.symbol?.toUpperCase() === ticker.toUpperCase()) ??
    results[0];

  if (!match?.conid) {
    throw new BrokerApiError(`No IBKR contract found for ${ticker}`, 'IBKR');
  }

  const optSection = match.sections?.find((s) => s.secType === 'OPT');
  const months = optSection?.months?.split(';').filter(Boolean) ?? [];

  return { conid: match.conid, months };
}

export const IBKR_BROKER_ID = 'IBKR' as const satisfies MarketDataBrokerType;
