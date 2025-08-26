import { rpcBatch, RpcCall } from './rpc';
import { withRetry } from './retry';
import { createAdaptivePool } from './pool';
import { SCAN } from './speed';

export type AddressPage = { addr: string; pageKey?: string; done?: boolean; chunks: any[] };

export function parseRpcUrls(input: string): string[] {
  return input.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
}

export async function scanManyAddresses(
  rpcInput: string, 
  addresses: string[], 
  signal?: AbortSignal, 
  onStats?: (s: any) => void
) {
  const rpcUrls = parseRpcUrls(rpcInput);
  if (!rpcUrls.length) throw new Error('RPC URL / API key is required');
  let nextRpc = 0; 
  const pick = () => rpcUrls[(nextRpc++) % rpcUrls.length];

  const pool = createAdaptivePool();
  const pending: AddressPage[] = addresses.map(a => ({ addr: a, chunks: [] }));
  let reqCounter = 0, retried = 0;

  const runBatch = async (addrs: string[], pageKey?: string) => {
    const calls: RpcCall[] = addrs.map((addr, i) => ({
      jsonrpc: '2.0', id: i + 1, method: 'alchemy_getTokenBalances',
      params: pageKey ? [addr, 'erc20', { pageKey }] : [addr, 'erc20'],
    }));
    const url = pick();

    const res = await withRetry(
      () => rpcBatch(url, calls, signal).then(r => { reqCounter++; return r; }),
      () => { retried++; pool.throttleDown(); }
    );
    pool.maybeRaise();

    // merge results back
    addrs.forEach((addr, i) => {
      const r = res[i]?.result ?? {};
      const entry = pending.find(p => p.addr === addr)!;
      if (Array.isArray(r.tokenBalances)) entry.chunks.push(...r.tokenBalances);
      entry.pageKey = r.pageKey;
      entry.done = !r.pageKey;
    });

    onStats?.({ reqCounter, retried, concurrency: pool.getLimit() });
  };

  // First page loop (batched)
  for (let i = 0; i < pending.length; i += SCAN.BATCH_SIZE_BAL) {
    const slice = pending.slice(i, i + SCAN.BATCH_SIZE_BAL).map(p => p.addr);
    await pool.schedule(() => runBatch(slice));
  }

  // Keep fetching next pages until all done — still in batches
  while (pending.some(p => !p.done && p.pageKey)) {
    const todo = pending.filter(p => p.pageKey);
    for (let i = 0; i < todo.length; i += SCAN.BATCH_SIZE_BAL) {
      const batch = todo.slice(i, i + SCAN.BATCH_SIZE_BAL);
      await pool.schedule(() => runBatch(batch.map(b => b.addr), batch[0].pageKey));
    }
  }

  return { pending, reqCounter, retried };
}