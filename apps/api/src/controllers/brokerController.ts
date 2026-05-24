import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth';
import { assertFeature } from '../services/entitlementService';
import {
  listBrokerConnections,
  revokeBrokerConnection,
} from '../services/brokerConnectionService';
import {
  buildOAuthAuthorizeUrl,
  connectDemoBroker,
  createOAuthState,
  frontendErrorRedirectUrl,
  frontendRedirectUrl,
  isOAuthBrokerConfigured,
  parseOAuthBroker,
  completeOAuthCallback,
} from '../services/brokerOAuthService';
import type { BrokerOAuthType } from '@wheeldesk/shared';

function brokerLabel(broker: BrokerOAuthType): string {
  return broker === 'TASTYTRADE' ? 'Tastytrade' : 'Schwab';
}

export async function listConnections(req: AuthRequest, res: Response) {
  const connections = await listBrokerConnections(req.userId!, isOAuthBrokerConfigured);
  res.json({
    connections,
    brokers: (['TASTYTRADE', 'SCHWAB'] as const).map((broker) => ({
      broker,
      label: brokerLabel(broker),
      oauthConfigured: isOAuthBrokerConfigured(broker),
    })),
  });
}

export async function startOAuth(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'brokerSync');
  const broker = parseOAuthBroker(String(req.params.broker ?? ''));
  if (!broker) {
    res.status(400).json({ error: 'Unsupported broker' });
    return;
  }
  if (!isOAuthBrokerConfigured(broker)) {
    res.json({
      broker,
      url: null,
      demoAvailable: true,
      message: `${brokerLabel(broker)} OAuth is not configured on the server. Use demo connect for local development.`,
    });
    return;
  }
  const state = createOAuthState(req.userId!, broker);
  res.json({
    broker,
    url: buildOAuthAuthorizeUrl(broker, state),
    demoAvailable: false,
  });
}

export async function connectDemo(req: AuthRequest, res: Response) {
  await assertFeature(req.userId!, 'brokerSync');
  const broker = parseOAuthBroker(String(req.params.broker ?? ''));
  if (!broker) {
    res.status(400).json({ error: 'Unsupported broker' });
    return;
  }
  await connectDemoBroker(req.userId!, broker);
  res.json({ ok: true, broker, mode: 'demo' });
}

export async function disconnectBroker(req: AuthRequest, res: Response) {
  const broker = parseOAuthBroker(String(req.params.broker ?? ''));
  if (!broker) {
    res.status(400).json({ error: 'Unsupported broker' });
    return;
  }
  await revokeBrokerConnection(req.userId!, broker);
  res.json({ ok: true });
}

export async function oauthCallback(req: AuthRequest, res: Response) {
  const broker = parseOAuthBroker(String(req.params.broker ?? ''));
  const code = typeof req.query.code === 'string' ? req.query.code : null;
  const state = typeof req.query.state === 'string' ? req.query.state : null;
  const oauthError = typeof req.query.error === 'string' ? req.query.error : null;

  if (!broker) {
    res.redirect(frontendErrorRedirectUrl('Unsupported broker'));
    return;
  }
  if (oauthError) {
    res.redirect(frontendErrorRedirectUrl(oauthError));
    return;
  }
  if (!code || !state) {
    res.redirect(frontendErrorRedirectUrl('Missing OAuth code or state'));
    return;
  }

  try {
    await completeOAuthCallback(broker, code, state);
    res.redirect(frontendRedirectUrl());
  } catch (e) {
    res.redirect(frontendErrorRedirectUrl(String(e)));
  }
}
