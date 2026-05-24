import type {
  BrokerStatus,
  MarketDataBrokerType,
  NormalizedIvRank,
  NormalizedOptionsChain,
  NormalizedQuote,
} from '@wheeldesk/shared';

export interface MarketDataProvider {
  readonly id: MarketDataBrokerType;
  getStatus(): Promise<BrokerStatus>;
  getQuote(ticker: string): Promise<NormalizedQuote>;
  getOptionsChain(ticker: string, opts?: OptionsChainRequest): Promise<NormalizedOptionsChain>;
  getIvRank(ticker: string): Promise<NormalizedIvRank>;
}

export interface OptionsChainRequest {
  /** IBKR month codes e.g. JAN25 — if omitted, uses nearest expirations */
  months?: string[];
  /** Limit strikes around underlying price (± dollars) */
  strikeWindow?: number;
  maxContracts?: number;
}

export class BrokerApiError extends Error {
  constructor(
    message: string,
    public readonly broker: MarketDataBrokerType,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = 'BrokerApiError';
  }
}
