import type { Response } from 'express';
import { createAlertSchema, updateAlertSchema } from '@wheeldesk/shared';
import type { AuthRequest } from '../middleware/auth';
import { prisma } from '../lib/prisma';
import { param } from '../utils/params';
import { decimal, toNumber } from '../lib/decimal';
import { evaluateUserAlerts } from '../services/alertEvaluationService';

export async function listAlerts(req: AuthRequest, res: Response) {
  const alerts = await prisma.alert.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
  });
  res.json(
    alerts.map((a) => ({ ...a, threshold: toNumber(a.threshold) }))
  );
}

export async function createAlert(req: AuthRequest, res: Response) {
  const body = createAlertSchema.parse(req.body);
  const alert = await prisma.alert.create({
    data: {
      userId: req.userId!,
      ticker: body.ticker,
      alertType: body.alertType,
      threshold: decimal(body.threshold),
      isActive: body.isActive,
    },
  });
  res.status(201).json({ ...alert, threshold: toNumber(alert.threshold) });
}

export async function updateAlert(req: AuthRequest, res: Response) {
  const body = updateAlertSchema.parse(req.body);
  const existing = await prisma.alert.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Alert not found' });
    return;
  }
  const alert = await prisma.alert.update({
    where: { id: param(req, 'id') },
    data: {
      ...body,
      threshold: body.threshold != null ? decimal(body.threshold) : undefined,
    },
  });
  res.json({ ...alert, threshold: toNumber(alert.threshold) });
}

export async function deleteAlert(req: AuthRequest, res: Response) {
  const existing = await prisma.alert.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Alert not found' });
    return;
  }
  await prisma.alert.delete({ where: { id: param(req, 'id') } });
  res.status(204).send();
}

export async function evaluateAlerts(req: AuthRequest, res: Response) {
  const results = await evaluateUserAlerts(req.userId!);
  res.json({
    evaluated: results.length,
    triggered: results.filter((r) => r.triggered),
  });
}

export async function resetAlert(req: AuthRequest, res: Response) {
  const existing = await prisma.alert.findFirst({
    where: { id: param(req, 'id'), userId: req.userId },
  });
  if (!existing) {
    res.status(404).json({ error: 'Alert not found' });
    return;
  }
  const alert = await prisma.alert.update({
    where: { id: param(req, 'id') },
    data: { triggeredAt: null },
  });
  res.json({ ...alert, threshold: toNumber(alert.threshold) });
}
