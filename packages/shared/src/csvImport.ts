/** Internal CSV field keys used for custom column mapping */
export const CSV_IMPORT_FIELDS = [
  'date',
  'ticker',
  'description',
  'action',
  'quantity',
  'amount',
  'strike',
  'brokerTradeId',
] as const;

export type CsvImportField = (typeof CSV_IMPORT_FIELDS)[number];

export const BROKER_DEFAULT_MAPPINGS: Record<string, Partial<Record<CsvImportField, string>>> = {
  TASTYTRADE: {
    date: 'Date',
    ticker: 'Symbol',
    description: 'Description',
    action: 'Action',
    quantity: 'Quantity',
    amount: 'Value',
  },
  SCHWAB: {
    date: 'DATE',
    ticker: 'SYMBOL',
    description: 'DESCRIPTION',
    quantity: 'QUANTITY',
    amount: 'AMOUNT',
    brokerTradeId: 'TRANSACTION ID',
  },
  WEBULL: {
    date: 'Filled Time',
    ticker: 'Symbol',
    action: 'Side',
    quantity: 'Qty',
    amount: 'Total',
    description: 'Name',
  },
};
