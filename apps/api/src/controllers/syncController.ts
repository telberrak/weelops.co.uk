import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import { ibkrSyncApplySchema } from '@wheeldesk/shared';
import { assertFeature } from '../services/entitlementService';
import { applyIbkrSync, previewIbkrSync } from '../services/ibkrSyncService';

export async function previewSync(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'brokerSync');
  const items = await previewIbkrSync(req.userId!);
  res.json({ items, count: items.length });
}

export async function applySync(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'brokerSync');
  const body = ibkrSyncApplySchema.parse(req.body);
  const result = await applyIbkrSync(req.userId!, body.accountId, body.items);
  res.json(result);
}
