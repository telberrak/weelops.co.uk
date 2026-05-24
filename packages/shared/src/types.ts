import type {
  AccountType,
  AlertType,
  CloseReason,
  OptionType,
  TradeType,
  WheelPhase,
  WheelStatus,
} from './enums';

export type WheelStatusType = (typeof WheelStatus)[number];
export type AccountTypeType = (typeof AccountType)[number];
export type TradeTypeType = (typeof TradeType)[number];
export type OptionTypeType = (typeof OptionType)[number];
export type CloseReasonType = (typeof CloseReason)[number];
export type AlertTypeType = (typeof AlertType)[number];
export type WheelPhaseType = (typeof WheelPhase)[number];

export interface UserSettings {
  targetDelta?: number;
  preferredDteMin?: number;
  preferredDteMax?: number;
  defaultAccountId?: string;
  monthlyIncomeTarget?: number;
  marketDataBroker?: 'IBKR' | 'STUB' | 'TASTYTRADE' | 'SCHWAB';
  /** When false, skip this user's alerts in the background scheduler */
  alertSchedulerEnabled?: boolean;
  /** Placeholder for future email notifications */
  alertEmailEnabled?: boolean;
  /** In-app alert toasts (future) */
  notifyInApp?: boolean;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface WheelSummary {
  totalPremiumCollected: number;
  effectiveCostBasis: number;
  annualizedReturn: number;
  daysActive: number;
  currentPhase: WheelPhaseType;
  capitalAtRisk: number;
  realizedPnl: number;
  unrealizedPnl: number;
}

export interface PortfolioAnalytics {
  totalRealizedPnl: number;
  capitalAtRisk: number;
  wheelWinRate: number;
  avgReturn: number;
  activeWheelsCount: number;
  monthlyPremiumIncome: number;
}

export interface ImportSummary {
  imported: number;
  skipped: number;
  errors: { row: number; message: string }[];
}
