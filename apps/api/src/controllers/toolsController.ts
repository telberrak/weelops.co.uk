import type { Response } from 'express';
import { rollAnalyzerSchema, rollWizardSchema } from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { toNumber } from '../lib/decimal';
import {
  computeEffectiveCostBasis,
  computeCapitalAtRisk,
} from '../utils/wheelCalculations';
import { decimal } from '../lib/decimal';
import { syncWheelFromTrades } from '../services/wheelSyncService';

export async function rollAnalyzer(req: AuthRequest, res: Response) {
  const body = rollAnalyzerSchema.parse(req.body);
  const trade = await prisma.trade.findFirst({
    where: { id: body.tradeId, account: { userId: req.userId } },
    include: { wheel: { include: { trades: true } } },
  });
  if (!trade) {
    res.status(404).json({ error: 'Trade not found' });
    return;
  }

  const currentStrike = trade.strike ? toNumber(trade.strike) : 0;
  const currentPremium = toNumber(trade.premium);
  const currentDte = trade.expiry
    ? Math.ceil((trade.expiry.getTime() - Date.now()) / 86400000)
    : 0;
  const basis = computeEffectiveCostBasis(trade.wheel.trades);
  const capital = computeCapitalAtRisk(trade.wheel.trades, 'CSP');

  const scenarios = body.scenarios.map((s) => {
    const newDte = Math.ceil(
      (new Date(s.newExpiry).getTime() - Date.now()) / 86400000
    );
    const additionalCredit = s.estimatedCredit * trade.contracts * trade.multiplier;
    const newBasis = basis - s.estimatedCredit;
    const newAnnualizedYield =
      capital > 0 && newDte > 0
        ? (additionalCredit / capital) * (365 / newDte) * 100
        : 0;
    const currentYield =
      capital > 0 && currentDte > 0
        ? (currentPremium * trade.contracts * trade.multiplier / capital) *
          (365 / currentDte) *
          100
        : 0;

    return {
      label: s.label,
      additionalCredit,
      newBreakEven: newBasis,
      newDte,
      newAnnualizedYield,
      netImprovement: newAnnualizedYield - currentYield,
      newStrike: s.newStrike,
      newExpiry: s.newExpiry,
    };
  });

  res.json({
    currentPosition: {
      tradeId: trade.id,
      ticker: trade.ticker,
      strike: currentStrike,
      premium: currentPremium,
      dte: currentDte,
      breakEven: basis,
    },
    scenarios,
  });
}

export async function rollWizard(req: AuthRequest, res: Response) {
  const body = rollWizardSchema.parse(req.body);
  const existing = await prisma.trade.findFirst({
    where: { id: body.closeTradeId, account: { userId: req.userId } },
    include: { wheel: true },
  });
  if (!existing || !existing.wheelId) {
    res.status(404).json({ error: 'Trade not found' });
    return;
  }

  const contracts = body.contracts ?? existing.contracts;
  const netCredit =
    (body.newPremium - (body.closePremium ?? toNumber(existing.premium))) *
    contracts *
    existing.multiplier;

  const result = await prisma.$transaction(async (tx) => {
    await tx.trade.update({
      where: { id: existing.id },
      data: {
        closeDate: body.closeDate,
        closeReason: 'ROLLED',
        premium: body.closePremium != null ? decimal(body.closePremium) : undefined,
      },
    });

    const opened = await tx.trade.create({
      data: {
        wheelId: existing.wheelId!,
        accountId: existing.accountId,
        tradeType: existing.tradeType,
        ticker: existing.ticker,
        optionType: existing.optionType,
        strike: decimal(body.newStrike),
        expiry: body.newExpiry,
        premium: decimal(body.newPremium),
        contracts,
        multiplier: existing.multiplier,
        openDate: body.closeDate,
        notes: body.notes,
      },
    });

    await tx.trade.update({
      where: { id: existing.id },
      data: { rollToTradeId: opened.id },
    });

    await syncWheelFromTrades(existing.wheelId!, tx);
    return { closedTradeId: existing.id, newTradeId: opened.id, netCredit };
  });

  res.status(201).json(result);
}
