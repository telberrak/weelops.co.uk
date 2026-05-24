import type { Alert } from '@prisma/client';
import type { UserSettings } from '@wheeldesk/shared';
import { prisma } from '../lib/prisma';
import { toNumber } from '../lib/decimal';
import { getQuote } from './marketDataService';
import { sendAlertEmail } from './emailService';
import { getUserSubscription } from './entitlementService';

export interface AlertEvaluationResult {
  alertId: string;
  ticker: string;
  alertType: string;
  triggered: boolean;
  message?: string;
}

function computeMinDte(expiry: Date): number {
  return Math.max(0, Math.ceil((expiry.getTime() - Date.now()) / 86400000));
}

async function evaluateAlert(alert: Alert): Promise<AlertEvaluationResult> {
  const threshold = toNumber(alert.threshold);
  const base: AlertEvaluationResult = {
    alertId: alert.id,
    ticker: alert.ticker,
    alertType: alert.alertType,
    triggered: false,
  };

  try {
    switch (alert.alertType) {
      case 'PRICE_ABOVE': {
        const quote = await getQuote(alert.ticker);
        if (quote.price >= threshold) {
          return {
            ...base,
            triggered: true,
            message: `Price $${quote.price.toFixed(2)} is above $${threshold}`,
          };
        }
        break;
      }
      case 'PRICE_BELOW': {
        const quote = await getQuote(alert.ticker);
        if (quote.price > 0 && quote.price <= threshold) {
          return {
            ...base,
            triggered: true,
            message: `Price $${quote.price.toFixed(2)} is below $${threshold}`,
          };
        }
        break;
      }
      case 'DTE_THRESHOLD': {
        const openTrades = await prisma.trade.findMany({
          where: {
            ticker: alert.ticker,
            closeDate: null,
            expiry: { not: null },
            account: { userId: alert.userId },
          },
        });
        const minDte = openTrades.reduce((min, t) => {
          const dte = computeMinDte(t.expiry!);
          return min === null ? dte : Math.min(min, dte);
        }, null as number | null);

        if (minDte !== null && minDte <= threshold) {
          return {
            ...base,
            triggered: true,
            message: `Nearest open option expires in ${minDte} DTE (threshold ${threshold})`,
          };
        }
        break;
      }
      case 'EARNINGS_WARNING': {
        const underlying = await prisma.underlying.findUnique({
          where: { ticker: alert.ticker },
        });
        if (underlying?.earningsDate) {
          const days = Math.ceil(
            (underlying.earningsDate.getTime() - Date.now()) / 86400000
          );
          if (days >= 0 && days <= threshold) {
            return {
              ...base,
              triggered: true,
              message: `Earnings in ${days} days (within ${threshold} day window)`,
            };
          }
        }
        break;
      }
    }
  } catch (e) {
    return {
      ...base,
      triggered: false,
      message: e instanceof Error ? e.message : 'Evaluation skipped',
    };
  }

  return base;
}

async function notifyAlertTriggered(alert: Alert, message: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: alert.userId },
    select: { email: true, settings: true },
  });
  if (!user) return;

  const settings = user.settings as UserSettings;
  if (settings.alertEmailEnabled !== true) return;

  try {
    const { limits } = await getUserSubscription(alert.userId);
    if (!limits.emailAlerts) return;
    await sendAlertEmail({
      to: user.email,
      ticker: alert.ticker,
      alertType: alert.alertType,
      message,
    });
  } catch {
    /* email is best-effort */
  }
}

export async function evaluateUserAlerts(userId: string): Promise<AlertEvaluationResult[]> {
  const alerts = await prisma.alert.findMany({
    where: { userId, isActive: true, triggeredAt: null },
  });

  const results: AlertEvaluationResult[] = [];

  for (const alert of alerts) {
    const result = await evaluateAlert(alert);
    results.push(result);

    if (result.triggered) {
      await prisma.alert.update({
        where: { id: alert.id },
        data: { triggeredAt: new Date() },
      });
      if (result.message) {
        await notifyAlertTriggered(alert, result.message);
      }
    }
  }

  return results;
}

export async function evaluateAllAlerts(): Promise<number> {
  const alerts = await prisma.alert.findMany({
    where: { isActive: true, triggeredAt: null },
    include: { user: { select: { settings: true } } },
  });

  let triggeredCount = 0;
  for (const alert of alerts) {
    const settings = alert.user.settings as UserSettings;
    if (settings.alertSchedulerEnabled === false) continue;

    const result = await evaluateAlert(alert);
    if (result.triggered) {
      triggeredCount++;
      await prisma.alert.update({
        where: { id: alert.id },
        data: { triggeredAt: new Date() },
      });
      if (result.message) {
        await notifyAlertTriggered(alert, result.message);
      }
    }
  }
  return triggeredCount;
}

export function startAlertScheduler(): void {
  const intervalMs = Number(process.env.ALERT_EVAL_INTERVAL_MS ?? 300_000);
  if (intervalMs <= 0) return;

  const run = () => {
    evaluateAllAlerts()
      .then((n) => {
        if (n > 0) console.log(`[alerts] Triggered ${n} alert(s)`);
      })
      .catch((err) => console.error('[alerts] Evaluation failed:', err));
  };

  run();
  setInterval(run, intervalMs);
  console.log(`[alerts] Scheduler started (every ${intervalMs / 1000}s)`);
}
