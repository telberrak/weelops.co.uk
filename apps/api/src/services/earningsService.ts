import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';

interface FinnhubEarningsRow {
  date?: string;
  symbol?: string;
}

export async function fetchNextEarningsDate(ticker: string): Promise<Date | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return null;

  const from = new Date().toISOString().slice(0, 10);
  const toDate = new Date();
  toDate.setFullYear(toDate.getFullYear() + 1);
  const to = toDate.toISOString().slice(0, 10);

  const url = `https://finnhub.io/api/v1/calendar/earnings?symbol=${encodeURIComponent(ticker)}&from=${from}&to=${to}&token=${apiKey}`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = (await res.json()) as { earningsCalendar?: FinnhubEarningsRow[] };
    const upcoming = (body.earningsCalendar ?? [])
      .filter((e) => e.date && e.date >= from)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const next = upcoming[0]?.date;
    return next ? new Date(next) : null;
  } catch (e) {
    logger.warn('[earnings] Finnhub fetch failed', { ticker, error: String(e) });
    return null;
  }
}

export async function refreshUserEarnings(userId: string): Promise<{ updated: number; skipped: number }> {
  const underlyings = await prisma.underlying.findMany({
    where: {
      wheels: { some: { account: { userId } } },
    },
  });

  let updated = 0;
  let skipped = 0;

  for (const u of underlyings) {
    const next = await fetchNextEarningsDate(u.ticker);
    if (!next) {
      skipped++;
      continue;
    }
    await prisma.underlying.update({
      where: { id: u.id },
      data: { earningsDate: next },
    });
    updated++;
  }

  return { updated, skipped };
}
