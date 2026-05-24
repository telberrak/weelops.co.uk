import {
  TIER_LIMITS,
  type SubscriptionTierType,
  type TierLimits,
} from '@wheeldesk/shared';
import { prisma } from '../lib/prisma';

export class EntitlementError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 403) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function getTierLimits(tier: string): TierLimits {
  const key = tier as SubscriptionTierType;
  return TIER_LIMITS[key] ?? TIER_LIMITS.FREE;
}

export async function getUserSubscription(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      subscriptionTier: true,
      subscriptionStatus: true,
      trialEndsAt: true,
      stripeCustomerId: true,
    },
  });

  const limits = getTierLimits(user.subscriptionTier);
  const active =
    user.subscriptionStatus === 'ACTIVE' || user.subscriptionStatus === 'TRIALING';

  return {
    tier: user.subscriptionTier,
    status: user.subscriptionStatus,
    limits: active ? limits : TIER_LIMITS.FREE,
    trialEndsAt: user.trialEndsAt,
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
  };
}

export async function assertCanCreateWheel(userId: string): Promise<void> {
  const { limits } = await getUserSubscription(userId);
  const count = await prisma.wheel.count({
    where: { account: { userId }, status: 'ACTIVE' },
  });
  if (count >= limits.maxWheels) {
    throw new EntitlementError(
      'LIMIT_WHEELS',
      `Active wheel limit reached (${limits.maxWheels}). Upgrade to Pro for more wheels.`
    );
  }
}

export async function assertCanCreateAccount(userId: string): Promise<void> {
  const { limits } = await getUserSubscription(userId);
  const count = await prisma.account.count({ where: { userId } });
  if (count >= limits.maxAccounts) {
    throw new EntitlementError(
      'LIMIT_ACCOUNTS',
      `Account limit reached (${limits.maxAccounts}). Upgrade to add more accounts.`
    );
  }
}

export async function assertFeature(
  userId: string,
  feature: keyof TierLimits
): Promise<void> {
  const { limits } = await getUserSubscription(userId);
  const allowed = limits[feature];
  if (typeof allowed === 'boolean' && !allowed) {
    throw new EntitlementError(
      'FEATURE_LOCKED',
      `This feature requires a Pro subscription.`
    );
  }
}
