export const BrokerOAuthBrokers = ['TASTYTRADE', 'SCHWAB'] as const;
export type BrokerOAuthType = (typeof BrokerOAuthBrokers)[number];

export interface BrokerConnectionSummary {
  id: string;
  broker: BrokerOAuthType;
  status: 'PENDING' | 'CONNECTED' | 'ERROR' | 'REVOKED';
  lastSyncAt: string | null;
  metadata: Record<string, unknown>;
  oauthConfigured: boolean;
}

export interface BrokerOAuthStartResponse {
  broker: BrokerOAuthType;
  url: string | null;
  demoAvailable: boolean;
  message?: string;
}
