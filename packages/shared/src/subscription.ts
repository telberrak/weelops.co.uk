export const SubscriptionTiers = ['FREE', 'PRO', 'PRO_PLUS', 'ADVISOR'] as const;
export type SubscriptionTierType = (typeof SubscriptionTiers)[number];

export const SubscriptionStatuses = ['ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELED'] as const;
export type SubscriptionStatusType = (typeof SubscriptionStatuses)[number];

export interface TierLimits {
  maxWheels: number;
  maxAccounts: number;
  brokerSync: boolean;
  emailAlerts: boolean;
  csvExport: boolean;
  ccScreener: boolean;
  openPositions: boolean;
  playbooks: boolean;
  maxPlaybooks: number;
}

export const TIER_LIMITS: Record<SubscriptionTierType, TierLimits> = {
  FREE: {
    maxWheels: 3,
    maxAccounts: 1,
    brokerSync: false,
    emailAlerts: false,
    csvExport: false,
    ccScreener: false,
    openPositions: true,
    playbooks: false,
    maxPlaybooks: 1,
  },
  PRO: {
    maxWheels: 999,
    maxAccounts: 5,
    brokerSync: true,
    emailAlerts: true,
    csvExport: true,
    ccScreener: true,
    openPositions: true,
    playbooks: true,
    maxPlaybooks: 20,
  },
  PRO_PLUS: {
    maxWheels: 999,
    maxAccounts: 20,
    brokerSync: true,
    emailAlerts: true,
    csvExport: true,
    ccScreener: true,
    openPositions: true,
    playbooks: true,
    maxPlaybooks: 50,
  },
  ADVISOR: {
    maxWheels: 999,
    maxAccounts: 999,
    brokerSync: true,
    emailAlerts: true,
    csvExport: true,
    ccScreener: true,
    openPositions: true,
    playbooks: true,
    maxPlaybooks: 999,
  },
};

export interface SubscriptionInfo {
  tier: SubscriptionTierType;
  status: SubscriptionStatusType;
  limits: TierLimits;
  stripeConfigured: boolean;
  trialEndsAt?: string | null;
}
