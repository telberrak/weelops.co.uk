import type { TradeType } from '@prisma/client';
import Papa from 'papaparse';
import {
  BROKER_DEFAULT_MAPPINGS,
  type CsvImportField,
} from '@wheeldesk/shared';
import { prisma } from '../lib/prisma';
import { decimal } from '../lib/decimal';
import { syncWheelFromTrades } from './wheelSyncService';

export interface NormalizedTrade {
  tradeType: TradeType;
  ticker: string;
  premium: number;
  contracts: number;
  openDate: Date;
  closeDate?: Date;
  strike?: number;
  expiry?: Date;
  brokerTradeId?: string;
  notes?: string;
}

export interface ImportPreviewRow extends NormalizedTrade {
  rowIndex: number;
  valid: boolean;
  issues: string[];
  duplicate?: boolean;
}

export interface ImportPreviewResult {
  headers: string[];
  sampleRows: Record<string, string>[];
  suggestedMapping: Partial<Record<CsvImportField, string>>;
  preview: ImportPreviewRow[];
  totalRows: number;
}

function parseDate(val: string): Date {
  const d = new Date(val);
  if (!isNaN(d.getTime())) return d;
  const parts = val.split('/');
  if (parts.length === 3) {
    return new Date(`${parts[2]}-${parts[0]}-${parts[1]}`);
  }
  return new Date();
}

function extractTicker(symbol: string): string {
  return symbol.replace(/\d+.*/, '').trim().toUpperCase();
}

function parseOptionDescription(desc: string): {
  strike?: number;
  expiry?: Date;
  optionType?: 'PUT' | 'CALL';
} {
  const match = desc.match(/(\d{1,2}\/\d{1,2}\/\d{2,4})\s+(\d+\.?\d*)\s*(P|C|Put|Call)/i);
  if (!match) return {};
  return {
    expiry: parseDate(match[1]!),
    strike: parseFloat(match[2]!),
    optionType: match[3]!.toUpperCase().startsWith('P') ? 'PUT' : 'CALL',
  };
}

function inferTradeType(action: string, description: string): TradeType {
  const a = action.toLowerCase();
  const d = description.toLowerCase();
  if (d.includes('dividend')) return 'DIVIDEND';
  if (d.includes('assigned') || d.includes('assignment')) return 'BUY_STOCK';
  if (d.includes('call')) {
    if (a.includes('sell') || a.includes('short') || a.includes('sto')) return 'SELL_CALL';
    return 'BUY_CALL';
  }
  if (d.includes('put')) {
    if (a.includes('sell') || a.includes('short') || a.includes('sto')) return 'SELL_PUT';
    return 'BUY_PUT';
  }
  if (a.includes('buy') && !d.includes('put') && !d.includes('call')) return 'BUY_STOCK';
  if (a.includes('sell') && !d.includes('put') && !d.includes('call')) return 'SELL_STOCK';
  if (a.includes('sell') || a.includes('short')) return 'SELL_PUT';
  return 'SELL_PUT';
}

function getCell(row: Record<string, string>, mapping: Partial<Record<CsvImportField, string>>, field: CsvImportField): string {
  const col = mapping[field];
  if (!col) return '';
  return (row[col] ?? '').trim();
}

export function suggestMapping(headers: string[], brokerFormat: string): Partial<Record<CsvImportField, string>> {
  const preset = BROKER_DEFAULT_MAPPINGS[brokerFormat] ?? {};
  const mapping: Partial<Record<CsvImportField, string>> = { ...preset };
  const lower = headers.map((h) => ({ h, l: h.toLowerCase() }));

  const find = (...candidates: string[]) =>
    lower.find(({ l }) => candidates.some((c) => l.includes(c)))?.h;

  if (!mapping.date) mapping.date = find('date', 'time', 'filled');
  if (!mapping.ticker) mapping.ticker = find('symbol', 'ticker');
  if (!mapping.description) mapping.description = find('description', 'name', 'details');
  if (!mapping.action) mapping.action = find('action', 'side', 'type');
  if (!mapping.quantity) mapping.quantity = find('quantity', 'qty', 'shares');
  if (!mapping.amount) mapping.amount = find('amount', 'value', 'total', 'proceeds');
  if (!mapping.brokerTradeId) mapping.brokerTradeId = find('transaction', 'order id', 'id');

  return mapping;
}

export function parseMappedRows(
  rows: Record<string, string>[],
  mapping: Partial<Record<CsvImportField, string>>
): NormalizedTrade[] {
  return rows
    .filter((row) => Object.values(row).some((v) => v?.trim()))
    .map((row) => {
      const desc = getCell(row, mapping, 'description');
      const action = getCell(row, mapping, 'action');
      const opt = parseOptionDescription(desc);
      const qty = Math.abs(parseFloat(getCell(row, mapping, 'quantity') || '1'));
      const amount = parseFloat(getCell(row, mapping, 'amount') || '0');
      const strikeRaw = getCell(row, mapping, 'strike');
      const strike = strikeRaw ? parseFloat(strikeRaw) : opt.strike;

      return {
        tradeType: inferTradeType(action, desc),
        ticker: extractTicker(getCell(row, mapping, 'ticker') || desc),
        premium: qty > 0 ? amount / (qty * 100) : amount,
        contracts: Math.max(1, Math.round(qty) || 1),
        openDate: parseDate(getCell(row, mapping, 'date') || new Date().toISOString()),
        strike,
        expiry: opt.expiry,
        brokerTradeId: getCell(row, mapping, 'brokerTradeId') || undefined,
        notes: desc || action,
      };
    })
    .filter((t) => t.ticker.length > 0);
}

export function parseTastytrade(rows: Record<string, string>[]): NormalizedTrade[] {
  return parseMappedRows(rows, BROKER_DEFAULT_MAPPINGS.TASTYTRADE!);
}

export function parseSchwab(rows: Record<string, string>[]): NormalizedTrade[] {
  return parseMappedRows(rows, BROKER_DEFAULT_MAPPINGS.SCHWAB!);
}

export function parseWebull(rows: Record<string, string>[]): NormalizedTrade[] {
  return rows
    .filter((r) => (r['Symbol'] ?? r['symbol']) && (r['Status'] ?? 'Filled') !== 'Cancelled')
    .map((r) => {
      const side = (r['Side'] ?? r['side'] ?? '').toLowerCase();
      const name = r['Name'] ?? r['name'] ?? '';
      const opt = parseOptionDescription(name);
      const qty = Math.abs(parseFloat(r['Qty'] ?? r['Quantity'] ?? '1'));
      const total = parseFloat(r['Total'] ?? r['Amount'] ?? '0');

      let tradeType: TradeType = 'SELL_PUT';
      if (name.toLowerCase().includes('call')) {
        tradeType = side.includes('sell') ? 'SELL_CALL' : 'BUY_CALL';
      } else if (name.toLowerCase().includes('put')) {
        tradeType = side.includes('sell') ? 'SELL_PUT' : 'BUY_PUT';
      } else if (side.includes('buy')) {
        tradeType = 'BUY_STOCK';
      } else if (side.includes('sell')) {
        tradeType = 'SELL_STOCK';
      }

      return {
        tradeType,
        ticker: extractTicker(r['Symbol'] ?? r['symbol'] ?? ''),
        premium: qty > 0 ? Math.abs(total) / (qty * 100) : 0,
        contracts: Math.max(1, Math.round(qty)),
        openDate: parseDate(r['Filled Time'] ?? r['Date'] ?? new Date().toISOString()),
        strike: opt.strike,
        expiry: opt.expiry,
        brokerTradeId: r['Order ID'] ?? r['Order Id'] ?? undefined,
        notes: name,
      };
    });
}

export function parseIbkr(content: string): NormalizedTrade[] {
  const lines = content.split('\n');
  const trades: NormalizedTrade[] = [];
  let inTrades = false;

  for (const line of lines) {
    if (line.includes('Trades,Data,Order')) {
      inTrades = true;
      continue;
    }
    if (inTrades && line.startsWith('Trades,Data,Summary')) break;
    if (!inTrades || !line.startsWith('Trades,Data,Order')) continue;

    const cols = line.split(',');
    const symbol = cols[6]?.trim() ?? '';
    const qty = Math.abs(parseFloat(cols[7] ?? '1'));
    const price = parseFloat(cols[8] ?? '0');
    const proceeds = parseFloat(cols[9] ?? '0');
    const dateStr = cols[7] ?? cols[8] ?? '';

    trades.push({
      tradeType: proceeds > 0 ? 'SELL_PUT' : 'BUY_PUT',
      ticker: extractTicker(symbol),
      premium: qty > 0 ? Math.abs(proceeds) / (qty * 100) : price,
      contracts: Math.max(1, Math.round(qty)),
      openDate: parseDate(dateStr),
      brokerTradeId: `${symbol}-${dateStr}-${proceeds}`,
      notes: symbol,
    });
  }
  return trades;
}

function normalizeFromFormat(
  csvContent: string,
  brokerFormat: string,
  rows: Record<string, string>[],
  columnMapping?: Partial<Record<CsvImportField, string>>
): NormalizedTrade[] {
  if (brokerFormat === 'CUSTOM' && columnMapping) {
    return parseMappedRows(rows, columnMapping);
  }
  if (columnMapping && Object.keys(columnMapping).length > 0) {
    return parseMappedRows(rows, columnMapping);
  }
  switch (brokerFormat) {
    case 'TASTYTRADE':
      return parseTastytrade(rows);
    case 'SCHWAB':
      return parseSchwab(rows);
    case 'IBKR':
      return parseIbkr(csvContent);
    case 'WEBULL':
      return parseWebull(rows);
    default:
      return parseTastytrade(rows);
  }
}

function validateTrade(row: NormalizedTrade, rowIndex: number): ImportPreviewRow {
  const issues: string[] = [];
  if (!row.ticker) issues.push('Missing ticker');
  if (!row.openDate || isNaN(row.openDate.getTime())) issues.push('Invalid date');
  if (row.contracts < 1) issues.push('Invalid contract count');
  if (Number.isNaN(row.premium)) issues.push('Invalid premium/amount');

  return {
    ...row,
    rowIndex,
    valid: issues.length === 0,
    issues,
  };
}

export async function previewImport(
  userId: string,
  accountId: string,
  csvContent: string,
  brokerFormat: string,
  columnMapping?: Partial<Record<CsvImportField, string>>
): Promise<ImportPreviewResult> {
  const account = await prisma.account.findFirst({ where: { id: accountId, userId } });
  if (!account) throw new Error('Account not found');

  const parsed = Papa.parse<Record<string, string>>(csvContent, {
    header: true,
    skipEmptyLines: true,
  });

  const headers = parsed.meta.fields ?? [];
  const suggestedMapping = {
    ...suggestMapping(headers, brokerFormat),
    ...columnMapping,
  };

  const normalized = normalizeFromFormat(csvContent, brokerFormat, parsed.data, suggestedMapping);

  const preview: ImportPreviewRow[] = [];
  for (let i = 0; i < normalized.length; i++) {
    const row = validateTrade(normalized[i]!, i + 1);
    if (row.brokerTradeId) {
      const existing = await prisma.trade.findFirst({
        where: { accountId, brokerTradeId: row.brokerTradeId },
      });
      if (existing) {
        row.duplicate = true;
        row.issues.push('Duplicate broker trade ID');
      }
    }
    preview.push(row);
  }

  return {
    headers,
    sampleRows: parsed.data.slice(0, 5),
    suggestedMapping,
    preview: preview.slice(0, 100),
    totalRows: normalized.length,
  };
}

export async function importTrades(
  userId: string,
  accountId: string,
  csvContent: string,
  brokerFormat: string,
  wheelId?: string,
  columnMapping?: Partial<Record<CsvImportField, string>>
) {
  const account = await prisma.account.findFirst({
    where: { id: accountId, userId },
  });
  if (!account) throw new Error('Account not found');

  const parsed = Papa.parse<Record<string, string>>(csvContent, {
    header: true,
    skipEmptyLines: true,
  });

  const mapping =
    columnMapping && Object.keys(columnMapping).length > 0
      ? columnMapping
      : suggestMapping(parsed.meta.fields ?? [], brokerFormat);

  const normalized = normalizeFromFormat(csvContent, brokerFormat, parsed.data, mapping);
  const summary = { imported: 0, skipped: 0, errors: [] as { row: number; message: string }[] };
  const syncedWheels = new Set<string>();

  for (let i = 0; i < normalized.length; i++) {
    const row = normalized[i]!;
    const validated = validateTrade(row, i + 1);
    if (!validated.valid) {
      summary.errors.push({ row: i + 1, message: validated.issues.join('; ') });
      continue;
    }

    try {
      if (row.brokerTradeId) {
        const existing = await prisma.trade.findFirst({
          where: { accountId, brokerTradeId: row.brokerTradeId },
        });
        if (existing) {
          summary.skipped++;
          continue;
        }
      }

      let targetWheelId = wheelId;
      if (!targetWheelId) {
        let underlying = await prisma.underlying.findUnique({
          where: { ticker: row.ticker },
        });
        if (!underlying) {
          underlying = await prisma.underlying.create({
            data: { ticker: row.ticker },
          });
        }

        let wheel = await prisma.wheel.findFirst({
          where: {
            accountId,
            underlyingId: underlying.id,
            status: 'ACTIVE',
          },
        });
        if (!wheel) {
          wheel = await prisma.wheel.create({
            data: {
              accountId,
              underlyingId: underlying.id,
              status: 'ACTIVE',
            },
          });
        }
        targetWheelId = wheel.id;
      }

      await prisma.trade.create({
        data: {
          wheelId: targetWheelId,
          accountId,
          tradeType: row.tradeType,
          ticker: row.ticker,
          premium: decimal(row.premium),
          contracts: row.contracts,
          openDate: row.openDate,
          closeDate: row.closeDate,
          strike: row.strike ? decimal(row.strike) : undefined,
          expiry: row.expiry,
          brokerTradeId: row.brokerTradeId,
          notes: row.notes,
          dte: row.expiry
            ? Math.ceil((row.expiry.getTime() - row.openDate.getTime()) / 86400000)
            : undefined,
        },
      });
      syncedWheels.add(targetWheelId);
      summary.imported++;
    } catch (e) {
      summary.errors.push({
        row: i + 1,
        message: e instanceof Error ? e.message : 'Unknown error',
      });
    }
  }

  for (const wheelId of syncedWheels) {
    await prisma.$transaction(async (tx) => syncWheelFromTrades(wheelId, tx));
  }

  return summary;
}
