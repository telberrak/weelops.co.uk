import { prisma } from '../lib/prisma';
import { ibkrFetch } from '../brokers/ibkr/ibkrClient';
import { logger } from '../lib/logger';

export interface IbkrFillRow {
  execution_id?: string;
  symbol?: string;
  side?: string;
  size?: string;
  price?: string;
  trade_time?: string;
  strike?: string;
  expiry?: string;
  put_or_call?: string;
}

export interface SyncPreviewItem {
  brokerRef: string;
  ticker: string;
  side: string;
  quantity: number;
  price: number;
  tradeTime?: string;
  matchedTradeId?: string;
  action: 'create' | 'skip' | 'match';
}

async function fetchIbkrTrades(): Promise<IbkrFillRow[]> {
  try {
    const data = await ibkrFetch<IbkrFillRow[] | { trades?: IbkrFillRow[] }>(
      '/iserver/account/trades'
    );
    if (Array.isArray(data)) return data;
    return data.trades ?? [];
  } catch (e) {
    logger.warn('[ibkr-sync] Could not fetch trades', { error: String(e) });
    return [];
  }
}

function mapSide(side?: string): string {
  const s = (side ?? '').toUpperCase();
  if (s.includes('B') && s.includes('S')) return 'UNKNOWN';
  if (s.startsWith('B')) return 'BUY';
  if (s.startsWith('S')) return 'SELL';
  return s || 'UNKNOWN';
}

export async function previewIbkrSync(userId: string): Promise<SyncPreviewItem[]> {
  const fills = await fetchIbkrTrades();
  const openTrades = await prisma.trade.findMany({
    where: { account: { userId }, closeDate: null },
    select: { id: true, ticker: true, tradeType: true, strike: true, expiry: true },
  });

  return fills.slice(0, 100).map((f, i) => {
    const ticker = (f.symbol ?? '').split(' ')[0]?.toUpperCase() ?? 'UNKNOWN';
    const qty = Number(f.size ?? 0);
    const price = Number(f.price ?? 0);
    const brokerRef = f.execution_id ?? `fill-${i}`;

    const match = openTrades.find(
      (t) =>
        t.ticker === ticker &&
        (!f.strike || !t.strike || Number(f.strike) === Number(t.strike))
    );

    return {
      brokerRef,
      ticker,
      side: mapSide(f.side),
      quantity: qty,
      price,
      tradeTime: f.trade_time,
      matchedTradeId: match?.id,
      action: match ? 'match' : qty > 0 ? 'create' : 'skip',
    };
  });
}

export async function applyIbkrSync(
  userId: string,
  accountId: string,
  items: Array<{ brokerRef: string; ticker: string; action: 'create' | 'skip' }>
): Promise<{ created: number; skipped: number }> {
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) throw new Error('Account not found');

  let created = 0;
  let skipped = 0;

  for (const item of items) {
    if (item.action === 'skip') {
      skipped++;
      continue;
    }

    let underlying = await prisma.underlying.findUnique({ where: { ticker: item.ticker } });
    if (!underlying) {
      underlying = await prisma.underlying.create({ data: { ticker: item.ticker } });
    }

    let wheel = await prisma.wheel.findFirst({
      where: { accountId, underlyingId: underlying.id, status: 'ACTIVE' },
    });
    if (!wheel) {
      wheel = await prisma.wheel.create({
        data: { accountId, underlyingId: underlying.id },
      });
    }

    await prisma.trade.create({
      data: {
        accountId,
        wheelId: wheel.id,
        ticker: item.ticker,
        tradeType: 'SELL_PUT',
        openDate: new Date(),
        premium: 0,
        contracts: 1,
        multiplier: 100,
        notes: `IBKR sync ${item.brokerRef}`,
      },
    });
    created++;
  }

  return { created, skipped };
}
