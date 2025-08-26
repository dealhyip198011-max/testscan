export interface TokenBalance {
  contractAddress: string;
  tokenBalance: string;
  priceUsd?: number;
  amount?: number;
  valueUsd?: number;
}

export interface WalletResult {
  privateKey: string;
  address: string;
  tokens: TokenBalance[];
  error?: string;
}

export interface TokenMetadata {
  decimals: number;
  symbol?: string;
  name?: string;
}

export interface ScannerPrefs {
  exceptionContracts: string[];
  removedTokenColumns: string[];
}

export interface ScanStats {
  reqCounter: number;
  retried: number;
  concurrency: number;
  addressesPerMin?: number;
  requestsPerSec?: number;
  pricesAttached?: number;
  totalContracts?: number;
  maskedApiKey?: string;
  priceEndpoint?: string;
}