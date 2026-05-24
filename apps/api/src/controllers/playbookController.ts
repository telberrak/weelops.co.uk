import type { Response } from 'express';
import { createPlaybookSchema, updatePlaybookSchema } from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { param } from '../utils/params';
import { assertFeature, EntitlementError, getUserSubscription } from '../services/entitlementService';

export async function listPlaybooks(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'playbooks');
  const playbooks = await prisma.playbook.findMany({
    where: { userId: req.userId },
    orderBy: { updatedAt: 'desc' },
  });
  res.json(playbooks);
}

export async function createPlaybook(req: AuthRequest, res: Response) {
  try {
    await assertFeature(req.userId!, 'playbooks');
    const { limits } = await getUserSubscription(req.userId!);
    const count = await prisma.playbook.count({ where: { userId: req.userId } });
    if (count >= limits.maxPlaybooks) {
      throw new EntitlementError(
        'LIMIT_PLAYBOOKS',
        `Playbook limit reached (${limits.maxPlaybooks}). Upgrade for more.`
      );
    }

    const body = createPlaybookSchema.parse(req.body);
    const playbook = await prisma.playbook.create({
      data: { userId: req.userId!, name: body.name, rules: body.rules },
    });
    res.status(201).json(playbook);
  } catch (e) {
    if (e instanceof EntitlementError) {
      res.status(e.status).json({ error: e.message, code: e.code });
      return;
    }
    throw e;
  }
}

export async function updatePlaybook(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'playbooks');
  const body = updatePlaybookSchema.parse(req.body);
  const existing = await prisma.playbook.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Playbook not found' });
    return;
  }
  const playbook = await prisma.playbook.update({
    where: { id: param(req, 'id') },
    data: {
      ...(body.name && { name: body.name }),
      ...(body.rules && { rules: body.rules }),
    },
  });
  res.json(playbook);
}

export async function deletePlaybook(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'playbooks');
  const existing = await prisma.playbook.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Playbook not found' });
    return;
  }
  await prisma.playbook.delete({ where: { id: param(req, 'id') } });
  res.status(204).send();
}
