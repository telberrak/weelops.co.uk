import { z } from 'zod';
import {
  AccountType,
  AlertType,
  CloseReason,
  OptionType,
  TradeType,
  WheelStatus,
} from './enums';

const decimal = z.coerce.number();
const positiveInt = z.coerce.number().int().positive();
const nonNegativeInt = z.coerce.number().int().nonnegative();

export const userSettingsSchema = z.object({
  targetDelta: z.number().min(0.05).max(0.5).optional(),
  preferredDteMin: z.number().int().min(1).max(365).optional(),
  preferredDteMax: z.number().int().min(1).max(365).optional(),
  defaultAccountId: z.string().uuid().optional(),
  monthlyIncomeTarget: z.number().nonnegative().optional(),
  marketDataBroker: z.enum(['IBKR', 'STUB', 'TASTYTRADE', 'SCHWAB']).optional(),
  alertSchedulerEnabled: z.boolean().optional(),
  alertEmailEnabled: z.boolean().optional(),
  notifyInApp: z.boolean().optional(),
});

export const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  totpToken: z.string().length(6).optional(),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().optional(),
});

export const createAccountSchema = z.object({
  name: z.string().min(1).max(100),
  brokerName: z.string().min(1).max(100),
  accountType: z.enum(AccountType),
  currency: z.string().length(3).default('USD'),
});

export const updateAccountSchema = createAccountSchema.partial();

export const createWheelSchema = z.object({
  accountId: z.string().uuid(),
  ticker: z.string().min(1).max(10).toUpperCase(),
  companyName: z.string().max(200).optional(),
  sector: z.string().max(100).optional(),
  notes: z.string().max(5000).optional(),
  targetCostBasis: decimal.optional(),
});

export const updateWheelSchema = z.object({
  status: z.enum(WheelStatus).optional(),
  notes: z.string().max(5000).optional(),
  targetCostBasis: decimal.optional(),
  endDate: z.coerce.date().optional().nullable(),
});

export const wheelListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(WheelStatus).optional(),
  ticker: z.string().optional(),
  accountId: z.string().uuid().optional(),
});

export const createTradeSchema = z.object({
  wheelId: z.string().uuid(),
  accountId: z.string().uuid(),
  tradeType: z.enum(TradeType),
  ticker: z.string().min(1).max(10).toUpperCase(),
  optionType: z.enum(OptionType).nullable().optional(),
  strike: decimal.nullable().optional(),
  expiry: z.coerce.date().nullable().optional(),
  dte: nonNegativeInt.optional(),
  premium: decimal,
  contracts: positiveInt.default(1),
  multiplier: positiveInt.default(100),
  openDate: z.coerce.date(),
  closeDate: z.coerce.date().nullable().optional(),
  closeReason: z.enum(CloseReason).nullable().optional(),
  rollFromTradeId: z.string().uuid().nullable().optional(),
  ivAtOpen: decimal.nullable().optional(),
  deltaAtOpen: decimal.nullable().optional(),
  brokerTradeId: z.string().max(200).nullable().optional(),
  notes: z.string().max(5000).optional(),
});

export const updateTradeSchema = createTradeSchema.partial();

export const tradeListQuerySchema = z.object({
  wheelId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
  ticker: z.string().max(10).optional(),
  status: z.enum(['open', 'closed']).optional(),
  tradeType: z.enum(TradeType).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(50),
});

export const createAlertSchema = z.object({
  ticker: z.string().min(1).max(10).toUpperCase(),
  alertType: z.enum(AlertType),
  threshold: decimal,
  isActive: z.boolean().default(true),
});

export const updateAlertSchema = createAlertSchema.partial();

export const csvImportSchema = z.object({
  accountId: z.string().uuid(),
  brokerFormat: z.enum(['TASTYTRADE', 'SCHWAB', 'IBKR', 'WEBULL', 'CUSTOM']),
  columnMapping: z.record(z.string()).optional(),
  wheelId: z.string().uuid().optional(),
});

export const updateProfileSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(1).max(100).optional(),
  settings: userSettingsSchema.optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const updateUnderlyingSchema = z.object({
  earningsDate: z.coerce.date().nullable().optional(),
  companyName: z.string().max(200).optional(),
  sector: z.string().max(100).optional(),
});

export const rollAnalyzerSchema = z.object({
  tradeId: z.string().uuid(),
  scenarios: z
    .array(
      z.object({
        label: z.string(),
        newStrike: decimal,
        newExpiry: z.coerce.date(),
        estimatedCredit: decimal,
      })
    )
    .min(1)
    .max(5),
});

export const screenerQuerySchema = z.object({
  ticker: z.string().min(1).max(10),
  deltaMin: z.coerce.number().min(0.05).max(0.5).default(0.1),
  deltaMax: z.coerce.number().min(0.05).max(0.5).default(0.4),
  dteMin: z.coerce.number().int().min(1).default(7),
  dteMax: z.coerce.number().int().min(1).default(60),
  minAnnualizedYield: z.coerce.number().min(0).default(0),
});

export const ccScreenerQuerySchema = z.object({
  ticker: z.string().min(1).max(10).optional(),
  wheelId: z.string().uuid().optional(),
  deltaMin: z.coerce.number().min(0.05).max(0.5).default(0.15),
  deltaMax: z.coerce.number().min(0.05).max(0.5).default(0.45),
  dteMin: z.coerce.number().int().min(1).default(7),
  dteMax: z.coerce.number().int().min(1).default(60),
  minYieldOnBasis: z.coerce.number().min(0).default(0),
});

export const rollWizardSchema = z.object({
  closeTradeId: z.string().uuid(),
  closeDate: z.coerce.date(),
  closePremium: decimal.optional(),
  newStrike: decimal,
  newExpiry: z.coerce.date(),
  newPremium: decimal,
  contracts: z.coerce.number().int().positive().optional(),
  notes: z.string().max(2000).optional(),
});

export const totpEnableSchema = z.object({
  token: z.string().length(6),
});

export const totpDisableSchema = z.object({
  token: z.string().length(6),
  password: z.string().min(1),
});

export const ibkrSyncApplySchema = z.object({
  accountId: z.string().uuid(),
  items: z.array(
    z.object({
      brokerRef: z.string(),
      ticker: z.string(),
      action: z.enum(['create', 'skip']),
    })
  ),
});

export const playbookRulesSchema = z.object({
  tickers: z.array(z.string().min(1).max(10)).max(20).optional(),
  deltaMin: z.number().min(0.05).max(0.5).optional(),
  deltaMax: z.number().min(0.05).max(0.5).optional(),
  dteMin: z.number().int().min(1).max(365).optional(),
  dteMax: z.number().int().min(1).max(365).optional(),
  minAnnualizedYield: z.number().min(0).optional(),
  mode: z.enum(['CSP', 'CC']).optional(),
});

export const createPlaybookSchema = z.object({
  name: z.string().min(1).max(100),
  rules: playbookRulesSchema,
});

export const updatePlaybookSchema = createPlaybookSchema.partial();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateAccountInput = z.infer<typeof createAccountSchema>;
export type CreateWheelInput = z.infer<typeof createWheelSchema>;
export type CreateTradeInput = z.infer<typeof createTradeSchema>;
export type CreateAlertInput = z.infer<typeof createAlertSchema>;
export type CsvImportInput = z.infer<typeof csvImportSchema>;
