import { rpcBatch, RpcCall } from './rpc';
import { withRetry } from './retry';
import { SCAN } from './speed';
import { TokenMetadata } from '../types';

export const metaCache = new Map<string, TokenMetadata>();

export async function fetchMetadataBatched(rpcUrl: string, contracts: string[], signal?: AbortSignal) {
  const unknown = contracts.filter(c => !metaCache.has(c));
  for (let i = 0; i < unknown.length; i += SCAN.META_BATCH_SIZE) {
    const chunk = unknown.slice(i, i + SCAN.META_BATCH_SIZE);
    const calls: RpcCall[] = chunk.map((c, idx) => ({
      jsonrpc: '2.0', id: idx + 1, method: 'alchemy_getTokenMetadata', params: [c]
    }));
    const res = await withRetry(() => rpcBatch(rpcUrl, calls, signal), () => {});
    chunk.forEach((c, idx) => {
      const m = res[idx]?.result ?? {};
      metaCache.set(c, { decimals: Number(m.decimals ?? 18), symbol: m.symbol, name: m.name });
    });
  }
}