export type RpcCall = { jsonrpc:'2.0'; id:number; method:string; params:any[] };

export async function rpcBatch(url: string, calls: RpcCall[], signal?: AbortSignal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: {'content-type':'application/json'},
    body: JSON.stringify(calls),
    signal,
  });
  const json = await res.json();
  return Array.isArray(json) ? json : [json];
}