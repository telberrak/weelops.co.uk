export const WheelStatus = ['ACTIVE', 'COMPLETED', 'PAUSED'] as const;
export const AccountType = ['INDIVIDUAL', 'IRA', 'JOINT', 'PAPER'] as const;
export const TradeType = [
  'SELL_PUT',
  'BUY_PUT',
  'SELL_CALL',
  'BUY_CALL',
  'BUY_STOCK',
  'SELL_STOCK',
  'DIVIDEND',
] as const;
export const OptionType = ['PUT', 'CALL'] as const;
export const CloseReason = [
  'EXPIRED',
  'ASSIGNED',
  'CALLED_AWAY',
  'BOUGHT_TO_CLOSE',
  'ROLLED',
] as const;
export const AlertType = [
  'PRICE_ABOVE',
  'PRICE_BELOW',
  'DTE_THRESHOLD',
  'EARNINGS_WARNING',
] as const;
export const WheelPhase = ['CSP', 'HOLDING', 'CC', 'COMPLETED'] as const;
