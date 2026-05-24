import { describe, it, expect } from 'vitest';
import { parseWebull, parseTastytrade, suggestMapping } from './csvImportService';

describe('csvImportService', () => {
  it('suggests Webull column mapping', () => {
    const mapping = suggestMapping(
      ['Filled Time', 'Symbol', 'Side', 'Qty', 'Total', 'Name'],
      'WEBULL'
    );
    expect(mapping.ticker).toBe('Symbol');
    expect(mapping.action).toBe('Side');
  });

  it('parses Webull option sell put row', () => {
    const rows = parseWebull([
      {
        'Filled Time': '2025-01-15 10:00:00',
        Symbol: 'AAPL250117P00170000',
        Side: 'Sell',
        Qty: '1',
        Total: '250',
        Name: 'AAPL 01/17/2025 170 Put',
        Status: 'Filled',
      },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tradeType).toBe('SELL_PUT');
    expect(rows[0]!.ticker).toBe('AAPL');
    expect(rows[0]!.strike).toBe(170);
  });

  it('parses Tastytrade preset rows', () => {
    const rows = parseTastytrade([
      {
        Date: '2025-01-10',
        Symbol: 'MSFT',
        Description: 'MSFT 02/21/2025 400 Put',
        Action: 'Sell to Open',
        Quantity: '1',
        Value: '320',
      },
    ]);
    expect(rows[0]!.ticker).toBe('MSFT');
    expect(rows[0]!.tradeType).toBe('SELL_PUT');
  });
});
