import { describe, it, expect } from 'vitest';
import { detectPhase } from '../utils/wheelCalculations';
import { computeSharesAssigned } from './wheelSyncService';

const baseTrade = {
  contracts: 1,
  multiplier: 100,
  closeDate: null as Date | null,
  closeReason: null as null,
  rollToTradeId: null as string | null,
  openDate: new Date('2025-01-01'),
};

describe('wheelSyncService', () => {
  it('computes shares from BUY_STOCK minus SELL_STOCK', () => {
    const trades = [
      { ...baseTrade, tradeType: 'BUY_STOCK' as const, contracts: 1 },
      { ...baseTrade, tradeType: 'SELL_STOCK' as const, contracts: 1, closeReason: 'CALLED_AWAY' as const },
    ];
    expect(computeSharesAssigned(trades)).toBe(0);
  });

  it('computes shares from assigned put when no stock row', () => {
    const trades = [
      {
        ...baseTrade,
        tradeType: 'SELL_PUT' as const,
        closeReason: 'ASSIGNED' as const,
        contracts: 2,
      },
    ];
    expect(computeSharesAssigned(trades)).toBe(200);
  });

  it('detects COMPLETED after shares called away', () => {
    const trades = [
      {
        ...baseTrade,
        tradeType: 'SELL_PUT' as const,
        premium: 2,
        closeDate: new Date('2025-02-01'),
        closeReason: 'ASSIGNED' as const,
      },
      { ...baseTrade, tradeType: 'BUY_STOCK' as const, premium: -170 },
      {
        ...baseTrade,
        tradeType: 'SELL_CALL' as const,
        premium: 1,
        closeDate: new Date('2025-03-01'),
      },
      {
        ...baseTrade,
        tradeType: 'SELL_STOCK' as const,
        premium: 175,
        closeDate: new Date('2025-04-01'),
        closeReason: 'CALLED_AWAY' as const,
      },
    ];
    expect(detectPhase(trades)).toBe('COMPLETED');
  });
});
