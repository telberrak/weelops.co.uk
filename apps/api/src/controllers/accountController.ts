import type { Response } from 'express';
import { createAccountSchema, updateAccountSchema } from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { param } from '../utils/params';
import { assertCanCreateAccount, EntitlementError } from '../services/entitlementService';

export async function listAccounts(req: AuthRequest, res: Response) {
  const accounts = await prisma.account.findMany({
    where: { userId: req.userId },
    orderBy: { name: 'asc' },
  });
  res.json(accounts);
}

export async function getAccount(req: AuthRequest, res: Response) {
  const account = await prisma.account.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!account) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  res.json(account);
}

export async function createAccount(req: AuthRequest, res: Response) {
  try {
    const body = createAccountSchema.parse(req.body);
    await assertCanCreateAccount(req.userId!);
    const account = await prisma.account.create({
      data: { ...body, userId: req.userId! },
    });
    res.status(201).json(account);
  } catch (e) {
    if (e instanceof EntitlementError) {
      res.status(e.status).json({ error: e.message, code: e.code });
      return;
    }
    throw e;
  }
}

export async function updateAccount(req: AuthRequest, res: Response) {
  const body = updateAccountSchema.parse(req.body);
  const existing = await prisma.account.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  const account = await prisma.account.update({
    where: { id: param(req, 'id') },
    data: body,
  });
  res.json(account);
}

export async function deleteAccount(req: AuthRequest, res: Response) {
  const existing = await prisma.account.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  await prisma.account.delete({ where: { id: param(req, 'id') } });
  res.status(204).send();
}
