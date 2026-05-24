import jwt from 'jsonwebtoken';
import type { BrokerOAuthType } from '@wheeldesk/shared';
import type { BrokerOAuthType as PrismaBroker } from '@prisma/client';
import { upsertBrokerConnection } from './brokerConnectionService';

const OAUTH_BROKERS: BrokerOAuthType[] = ['TASTYTRADE', 'SCHWAB'];

export function parseOAuthBroker(value: string): PrismaBroker | null {
  const upper = value.toUpperCase();
  if (upper === 'TASTYTRADE' || upper === 'SCHWAB') return upper;
  return null;
}

export function isOAuthBrokerConfigured(broker: BrokerOAuthType): boolean {
  if (broker === 'TASTYTRADE') {
    return Boolean(
      process.env.TASTYTRADE_CLIENT_ID &&
        process.env.TASTYTRADE_CLIENT_SECRET &&
        process.env.TASTYTRADE_REDIRECT_URI
    );
  }
  if (broker === 'SCHWAB') {
    return Boolean(
      process.env.SCHWAB_APP_KEY &&
        process.env.SCHWAB_APP_SECRET &&
        process.env.SCHWAB_REDIRECT_URI
    );
  }
  return false;
}

function oauthSecret(): string {
  return process.env.JWT_ACCESS_SECRET ?? 'dev-oauth-state-secret';
}

export function createOAuthState(userId: string, broker: BrokerOAuthType): string {
  return jwt.sign({ purpose: 'broker_oauth', userId, broker }, oauthSecret(), {
    expiresIn: '10m',
  });
}

export function verifyOAuthState(state: string): { userId: string; broker: BrokerOAuthType } {
  const payload = jwt.verify(state, oauthSecret()) as {
    purpose?: string;
    userId?: string;
    broker?: BrokerOAuthType;
  };
  if (payload.purpose !== 'broker_oauth' || !payload.userId || !payload.broker) {
    throw new Error('Invalid OAuth state');
  }
  if (!OAUTH_BROKERS.includes(payload.broker)) {
    throw new Error('Unsupported broker in OAuth state');
  }
  return { userId: payload.userId, broker: payload.broker };
}

export function buildOAuthAuthorizeUrl(broker: BrokerOAuthType, state: string): string {
  if (broker === 'TASTYTRADE') {
    const params = new URLSearchParams({
      client_id: process.env.TASTYTRADE_CLIENT_ID!,
      redirect_uri: process.env.TASTYTRADE_REDIRECT_URI!,
      response_type: 'code',
      scope: 'read',
      state,
    });
    return `https://api.tastytrade.com/oauth/authorize?${params}`;
  }
  const params = new URLSearchParams({
    client_id: process.env.SCHWAB_APP_KEY!,
    redirect_uri: process.env.SCHWAB_REDIRECT_URI!,
    response_type: 'code',
    state,
  });
  return `https://api.schwabapi.com/v1/oauth/authorize?${params}`;
}

async function exchangeCodeForTokens(
  broker: BrokerOAuthType,
  code: string
): Promise<{ accessToken: string; refreshToken?: string; expiresAt?: string }> {
  if (broker === 'TASTYTRADE') {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: process.env.TASTYTRADE_CLIENT_ID!,
      client_secret: process.env.TASTYTRADE_CLIENT_SECRET!,
      redirect_uri: process.env.TASTYTRADE_REDIRECT_URI!,
    });
    const res = await fetch('https://api.tastytrade.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      throw new Error(`Tastytrade token exchange failed (${res.status})`);
    }
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) throw new Error('Tastytrade token response missing access_token');
    const expiresAt =
      data.expires_in != null
        ? new Date(Date.now() + data.expires_in * 1000).toISOString()
        : undefined;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt,
    };
  }

  const basic = Buffer.from(
    `${process.env.SCHWAB_APP_KEY!}:${process.env.SCHWAB_APP_SECRET!}`
  ).toString('base64');
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: process.env.SCHWAB_REDIRECT_URI!,
  });
  const res = await fetch('https://api.schwabapi.com/v1/oauth/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${basic}`,
    },
    body,
  });
  if (!res.ok) {
    throw new Error(`Schwab token exchange failed (${res.status})`);
  }
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) throw new Error('Schwab token response missing access_token');
  const expiresAt =
    data.expires_in != null
      ? new Date(Date.now() + data.expires_in * 1000).toISOString()
      : undefined;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt,
  };
}

export async function completeOAuthCallback(
  broker: BrokerOAuthType,
  code: string,
  state: string
): Promise<{ userId: string; broker: BrokerOAuthType }> {
  const { userId } = verifyOAuthState(state);
  const tokens = await exchangeCodeForTokens(broker, code);
  await upsertBrokerConnection(userId, broker, tokens, 'CONNECTED', {
    connectedAt: new Date().toISOString(),
  });
  return { userId, broker };
}

export async function connectDemoBroker(userId: string, broker: BrokerOAuthType) {
  await upsertBrokerConnection(
    userId,
    broker,
    {
      accessToken: `demo-${broker.toLowerCase()}-${userId.slice(0, 8)}`,
      demo: true,
    },
    'CONNECTED',
    { mode: 'demo', connectedAt: new Date().toISOString() }
  );
}

export function frontendRedirectUrl(path = '/settings'): string {
  const origin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  return `${origin}${path}?brokerConnected=1`;
}

export function frontendErrorRedirectUrl(message: string): string {
  const origin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  return `${origin}/settings?brokerError=${encodeURIComponent(message)}`;
}
