import { logger } from '../lib/logger';

const RESEND_API = 'https://api.resend.com/emails';

export interface AlertEmailPayload {
  to: string;
  ticker: string;
  alertType: string;
  message: string;
}

export async function sendAlertEmail(payload: AlertEmailPayload): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? 'WheelDesk <alerts@wheeldesk.app>';

  if (!apiKey) {
    logger.info('[email] Alert (dev mode)', { ...payload });
    return false;
  }

  const subject = `WheelDesk alert: ${payload.ticker} — ${payload.alertType.replace(/_/g, ' ')}`;
  const html = `
    <h2>WheelDesk alert triggered</h2>
    <p><strong>${payload.ticker}</strong> — ${payload.alertType.replace(/_/g, ' ')}</p>
    <p>${payload.message}</p>
    <p style="color:#666;font-size:12px">Manage alerts in WheelDesk Settings.</p>
  `;

  try {
    const res = await fetch(RESEND_API, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [payload.to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      logger.error('[email] Resend failed', { status: res.status, text });
      return false;
    }
    return true;
  } catch (e) {
    logger.error('[email] Send failed', { error: String(e) });
    return false;
  }
}
