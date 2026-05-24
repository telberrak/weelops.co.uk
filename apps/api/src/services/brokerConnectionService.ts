import type { BrokerOAuthType, BrokerConnectionSummary } from '@wheeldesk/shared';
import type { BrokerConnection, BrokerConnectionStatus, BrokerOAuthType as PrismaBroker, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { decryptJson, encryptJson } from '../lib/tokenCrypto';

export interface StoredBrokerTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
  demo?: boolean;
}

function toSummary(
  row: BrokerConnection,
  oauthConfigured: boolean
): BrokerConnectionSummary {
  return {
    id: row.id,
    broker: row.broker as BrokerOAuthType,
    status: row.status,
    lastSyncAt: row.lastSyncAt?.toISOString() ?? null,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    oauthConfigured,
  };
}

export async function listBrokerConnections(
  userId: string,
  oauthConfiguredFor: (broker: BrokerOAuthType) => boolean
): Promise<BrokerConnectionSummary[]> {
  const rows = await prisma.brokerConnection.findMany({
    where: { userId },
    orderBy: { broker: 'asc' },
  });
  return rows.map((r) => toSummary(r, oauthConfiguredFor(r.broker as BrokerOAuthType)));
}

export async function upsertBrokerConnection(
  userId: string,
  broker: PrismaBroker,
  tokens: StoredBrokerTokens,
  status: BrokerConnectionStatus = 'CONNECTED',
  metadata: Record<string, unknown> = {}
) {
  const accessTokenEnc = encryptJson(tokens);
  const meta = metadata as Prisma.InputJsonValue;
  return prisma.brokerConnection.upsert({
    where: { userId_broker: { userId, broker } },
    create: {
      userId,
      broker,
      status,
      accessTokenEnc,
      metadata: meta,
    },
    update: {
      status,
      accessTokenEnc,
      metadata: meta,
    },
  });
}

export async function revokeBrokerConnection(userId: string, broker: PrismaBroker) {
  const existing = await prisma.brokerConnection.findUnique({
    where: { userId_broker: { userId, broker } },
  });
  if (!existing) return null;
  return prisma.brokerConnection.update({
    where: { id: existing.id },
    data: {
      status: 'REVOKED',
      accessTokenEnc: null,
      metadata: {},
    },
  });
}

export async function getBrokerTokens(
  userId: string,
  broker: PrismaBroker
): Promise<StoredBrokerTokens | null> {
  const row = await prisma.brokerConnection.findUnique({
    where: { userId_broker: { userId, broker } },
  });
  if (!row?.accessTokenEnc || row.status !== 'CONNECTED') return null;
  try {
    return decryptJson<StoredBrokerTokens>(row.accessTokenEnc);
  } catch {
    return null;
  }
}

export async function touchBrokerSync(userId: string, broker: PrismaBroker) {
  await prisma.brokerConnection.updateMany({
    where: { userId, broker, status: 'CONNECTED' },
    data: { lastSyncAt: new Date() },
  });
}
