import { describe, it, expect } from 'vitest';
import {
  computeTotalPremium,
  detectPhase,
  computeEffectiveCostBasis,
  computeAnnualizedReturn,
} from './wheelCalculations';

const baseTrade = {
  contracts: 1,
  multiplier: 100,
  closeDate: null as Date | null,
  closeReason: null as null,
  rollToTradeId: null as string | null,
};

describe('wheelCalculations', () => {
  it('computes total premium', () => {
    const trades = [
      { ...baseTrade, tradeType: 'SELL_PUT' as const, premium: 2, openDate: new Date() },
      { ...baseTrade, tradeType: 'SELL_CALL' as const, premium: 1.5, openDate: new Date() },
    ];
    expect(computeTotalPremium(trades)).toBe(350);
  });

  it('detects CSP phase', () => {
    const trades = [
      {
        ...baseTrade,
        tradeType: 'SELL_PUT' as const,
        premium: 2,
        openDate: new Date(),
        strike: 100,
      },
    ];
    expect(detectPhase(trades)).toBe('CSP');
  });

  it('computes annualized return', () => {
    const result = computeAnnualizedReturn(500, 17000, new Date(Date.now() - 30 * 86400000));
    expect(result).toBeGreaterThan(0);
  });

  it('computes cost basis after assignment', () => {
    const trades = [
      {
        ...baseTrade,
        tradeType: 'SELL_PUT' as const,
        premium: 2,
        strike: 170,
        openDate: new Date(),
        closeReason: 'ASSIGNED' as const,
      },
      {
        ...baseTrade,
        tradeType: 'BUY_STOCK' as const,
        premium: -170,
        openDate: new Date(),
      },
    ];
    const basis = computeEffectiveCostBasis(trades);
    expect(basis).toBeLessThan(170);
  });
});
