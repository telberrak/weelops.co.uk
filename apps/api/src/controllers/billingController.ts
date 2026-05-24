import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import {
  createCheckoutSession,
  createPortalSession,
  devUpgradeUser,
  handleStripeWebhook,
} from '../services/stripeService';
import { getUserSubscription } from '../services/entitlementService';

export async function getSubscription(req: AuthRequest, res: Response) {
  const info = await getUserSubscription(req.userId!);
  res.json(info);
}

export async function checkout(req: AuthRequest, res: Response) {
  const plan = req.body?.plan === 'yearly' ? 'yearly' : 'monthly';
  const result = await createCheckoutSession(req.userId!, plan);
  if ('error' in result) {
    res.status(503).json({ error: result.error });
    return;
  }
  res.json(result);
}

export async function portal(req: AuthRequest, res: Response) {
  const result = await createPortalSession(req.userId!);
  if ('error' in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json(result);
}

export async function devUpgrade(req: AuthRequest, res: Response) {
  try {
    await devUpgradeUser(req.userId!);
    const info = await getUserSubscription(req.userId!);
    res.json(info);
  } catch (e) {
    res.status(403).json({ error: e instanceof Error ? e.message : 'Forbidden' });
  }
}

export async function handleWebhook(req: AuthRequest, res: Response) {
  const signature = req.headers['stripe-signature'] as string | undefined;
  const result = await handleStripeWebhook(req.body as Buffer, signature);
  if (!result.received) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ received: true });
}
