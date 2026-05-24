import type { Response } from 'express';
import { screenerQuerySchema, ccScreenerQuerySchema } from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import * as market from '../services/marketDataService';
import { listMarketDataBrokers, PLANNED_BROKERS } from '../brokers/registry';
import { BrokerApiError } from '../brokers/types';
import { assertFeature } from '../services/entitlementService';
import { computeEffectiveCostBasis } from '../utils/wheelCalculations';

async function resolveBroker(req: AuthRequest): Promise<string | undefined> {
  if (typeof req.query.broker === 'string' && req.query.broker) {
    return req.query.broker;
  }
  if (!req.userId) return undefined;
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: { settings: true },
  });
  const settings = user?.settings as { marketDataBroker?: string } | null;
  return settings?.marketDataBroker;
}

function brokerError(res: Response, e: unknown) {
  if (e instanceof BrokerApiError) {
    res.status(502).json({ error: e.message, broker: e.broker });
    return;
  }
  res.status(502).json({ error: 'Market data request failed', message: String(e) });
}

export async function getBrokerStatus(req: AuthRequest, res: Response) {
  try {
    const broker = await resolveBroker(req);
    const status = await market.getBrokerStatus(broker);
    res.json({
      ...status,
      activeBroker: market.getActiveBrokerId(broker),
      available: listMarketDataBrokers(),
      planned: PLANNED_BROKERS,
    });
  } catch (e) {
    brokerError(res, e);
  }
}

export async function getQuote(req: AuthRequest, res: Response) {
  try {
    const ticker = Array.isArray(req.params.ticker) ? req.params.ticker[0]! : req.params.ticker!;
    const broker = await resolveBroker(req);
    const data = await market.getQuote(ticker, broker);
    res.json(data);
  } catch (e) {
    brokerError(res, e);
  }
}

export async function getOptions(req: AuthRequest, res: Response) {
  try {
    const ticker = Array.isArray(req.params.ticker) ? req.params.ticker[0]! : req.params.ticker!;
    const broker = await resolveBroker(req);
    const data = await market.getOptionsChain(ticker, broker);
    res.json(data);
  } catch (e) {
    brokerError(res, e);
  }
}

export async function getIvRank(req: AuthRequest, res: Response) {
  try {
    const ticker = Array.isArray(req.params.ticker) ? req.params.ticker[0]! : req.params.ticker!;
    const broker = await resolveBroker(req);
    const data = await market.getIvRank(ticker, broker);
    res.json(data);
  } catch (e) {
    brokerError(res, e);
  }
}

export async function screener(req: AuthRequest, res: Response) {
  const query = screenerQuerySchema.parse(req.query);
  try {
    const broker = await resolveBroker(req);
    const [chain, quote, ivRank] = await Promise.all([
      market.getOptionsChain(query.ticker, broker, {
        strikeWindow: 40,
        maxContracts: 120,
      }),
      market.getQuote(query.ticker, broker),
      market.getIvRank(query.ticker, broker).catch(() => null),
    ]);

    const currentPrice = quote.price;
    const puts = chain.puts
      .map((p) => {
        const annualizedYield =
          p.strike > 0 && p.dte > 0 ? ((p.mid / p.strike) * (365 / p.dte)) * 100 : 0;
        const distancePct =
          currentPrice > 0 ? ((currentPrice - p.strike) / currentPrice) * 100 : 0;

        return {
          strike: p.strike,
          bid: p.bid,
          ask: p.ask,
          mid: p.mid,
          delta: p.delta,
          theta: p.theta,
          iv: p.impliedVolatility,
          dte: p.dte,
          expiry: p.expiry,
          annualizedYield,
          distancePct,
        };
      })
      .filter(
        (p) =>
          p.delta >= query.deltaMin &&
          p.delta <= query.deltaMax &&
          p.dte >= query.dteMin &&
          p.dte <= query.dteMax &&
          p.annualizedYield >= query.minAnnualizedYield
      );

    res.json({
      ticker: query.ticker,
      currentPrice,
      broker: chain.broker,
      ivRank: ivRank?.ivRank ?? null,
      ivPercentile: ivRank?.ivPercentile ?? null,
      puts,
    });
  } catch (e) {
    brokerError(res, e);
  }
}

export async function ccScreener(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'ccScreener');
  const query = ccScreenerQuerySchema.parse(req.query);

  const wheels = await prisma.wheel.findMany({
    where: {
      account: { userId: req.userId },
      status: 'ACTIVE',
      ...(query.wheelId && { id: query.wheelId }),
      ...(query.ticker && { underlying: { ticker: query.ticker.toUpperCase() } }),
    },
    include: { underlying: true, trades: true },
  });

  const results: Array<{
    wheelId: string;
    ticker: string;
    costBasis: number;
    shares: number;
    currentPrice: number;
    calls: Array<Record<string, number | string>>;
  }> = [];

  try {
    const broker = await resolveBroker(req);

    for (const wheel of wheels) {
      const costBasis = computeEffectiveCostBasis(wheel.trades);
      const stockBuy = wheel.trades.find((t) => t.tradeType === 'BUY_STOCK' && !t.closeDate);
      const shares = stockBuy?.contracts ?? 100;

      const [chain, quote] = await Promise.all([
        market.getOptionsChain(wheel.underlying.ticker, broker, {
          strikeWindow: 30,
          maxContracts: 80,
        }),
        market.getQuote(wheel.underlying.ticker, broker),
      ]);

      const currentPrice = quote.price;
      const calls = chain.calls
        .map((c) => {
          const yieldOnBasis =
            costBasis > 0 && c.dte > 0
              ? ((c.mid / costBasis) * (365 / c.dte)) * 100
              : 0;
          const otmPct =
            currentPrice > 0 ? ((c.strike - currentPrice) / currentPrice) * 100 : 0;
          return {
            strike: c.strike,
            bid: c.bid,
            ask: c.ask,
            mid: c.mid,
            delta: c.delta,
            iv: c.impliedVolatility,
            dte: c.dte,
            expiry: c.expiry,
            yieldOnBasis,
            otmPct,
          };
        })
        .filter(
          (c) =>
            c.delta >= query.deltaMin &&
            c.delta <= query.deltaMax &&
            c.dte >= query.dteMin &&
            c.dte <= query.dteMax &&
            c.yieldOnBasis >= query.minYieldOnBasis &&
            c.strike >= costBasis
        );

      results.push({
        wheelId: wheel.id,
        ticker: wheel.underlying.ticker,
        costBasis,
        shares,
        currentPrice,
        calls,
      });
    }

    res.json({ results });
  } catch (e) {
    brokerError(res, e);
  }
}
