import Stripe from 'stripe';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';

function createStripeClient(key: string) {
  return new Stripe(key);
}

type StripeClient = ReturnType<typeof createStripeClient>;
let stripe: StripeClient | null = null;

function getStripe(): StripeClient | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!stripe) stripe = createStripeClient(key);
  return stripe;
}

function appUrl(): string {
  return process.env.CORS_ORIGIN ?? 'http://localhost:5173';
}

function priceIdForPlan(plan: 'monthly' | 'yearly'): string | undefined {
  return plan === 'yearly'
    ? process.env.STRIPE_PRICE_PRO_YEARLY
    : process.env.STRIPE_PRICE_PRO_MONTHLY;
}

export async function ensureStripeCustomer(userId: string): Promise<string | null> {
  const client = getStripe();
  if (!client) return null;

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.stripeCustomerId) return user.stripeCustomerId;

  const customer = await client.customers.create({
    email: user.email,
    name: user.name ?? undefined,
    metadata: { userId },
  });

  await prisma.user.update({
    where: { id: userId },
    data: { stripeCustomerId: customer.id },
  });

  return customer.id;
}

export async function createCheckoutSession(
  userId: string,
  plan: 'monthly' | 'yearly'
): Promise<{ url: string } | { error: string }> {
  const client = getStripe();
  const priceId = priceIdForPlan(plan);
  if (!client || !priceId) {
    return { error: 'Stripe is not configured. Set STRIPE_SECRET_KEY and price IDs.' };
  }

  const customerId = await ensureStripeCustomer(userId);
  if (!customerId) return { error: 'Could not create Stripe customer' };

  const session = await client.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl()}/settings?billing=success`,
    cancel_url: `${appUrl()}/settings?billing=canceled`,
    metadata: { userId },
  });

  if (!session.url) return { error: 'Checkout session missing URL' };
  return { url: session.url };
}

export async function createPortalSession(
  userId: string
): Promise<{ url: string } | { error: string }> {
  const client = getStripe();
  if (!client) return { error: 'Stripe is not configured' };

  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.stripeCustomerId) {
    return { error: 'No billing account. Subscribe first.' };
  }

  const session = await client.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${appUrl()}/settings`,
  });

  return { url: session.url };
}

async function applySubscription(
  customerId: string,
  subscriptionId: string | null,
  status: string,
  tier: 'FREE' | 'PRO' = 'PRO'
): Promise<void> {
  const user = await prisma.user.findFirst({ where: { stripeCustomerId: customerId } });
  if (!user) {
    logger.warn('Stripe webhook: unknown customer', { customerId });
    return;
  }

  const statusMap: Record<string, 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED'> = {
    active: 'ACTIVE',
    trialing: 'TRIALING',
    past_due: 'PAST_DUE',
    canceled: 'CANCELED',
    unpaid: 'PAST_DUE',
  };

  await prisma.user.update({
    where: { id: user.id },
    data: {
      stripeSubscriptionId: subscriptionId,
      subscriptionTier: status === 'canceled' || status === 'unpaid' ? 'FREE' : tier,
      subscriptionStatus: statusMap[status] ?? 'ACTIVE',
    },
  });
}

export async function handleStripeWebhook(
  payload: Buffer,
  signature: string | undefined
): Promise<{ received: boolean; error?: string }> {
  const client = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!client || !secret) return { received: false, error: 'Webhook not configured' };
  if (!signature) return { received: false, error: 'Missing signature' };

  let event: { type: string; data: { object: Record<string, unknown> } };
  try {
    event = client.webhooks.constructEvent(payload, signature, secret) as unknown as {
      type: string;
      data: { object: Record<string, unknown> };
    };
  } catch (e) {
    return { received: false, error: e instanceof Error ? e.message : 'Invalid signature' };
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as {
        customer?: string | { id: string };
        subscription?: string | { id: string };
      };
      if (session.customer && session.subscription) {
        await applySubscription(
          String(session.customer),
          String(session.subscription),
          'active'
        );
      }
      break;
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object as { customer?: string; id?: string; status?: string };
      await applySubscription(
        String(sub.customer),
        sub.status === 'canceled' ? null : String(sub.id),
        sub.status ?? 'canceled'
      );
      break;
    }
    default:
      break;
  }

  return { received: true };
}

export async function devUpgradeUser(userId: string): Promise<void> {
  if (process.env.NODE_ENV === 'production' && process.env.STRIPE_SECRET_KEY) {
    throw new Error('Dev upgrade disabled in production with Stripe configured');
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      subscriptionTier: 'PRO',
      subscriptionStatus: 'ACTIVE',
    },
  });
}
