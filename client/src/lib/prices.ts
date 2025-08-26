import { getAddress, formatUnits } from 'ethers';
import { extractAlchemyApiKey } from './alchemyKey';

export interface TokenPrice {
  contract: string;
  priceUsd: number;
}

export interface PricedToken {
  contractAddress: string;
  tokenBalance: string;
  priceUsd?: number;
  amount?: number;
  valueUsd?: number;
}

export async function fetchPricesByAddress(
  apiKeyOrRpc: string, 
  contracts: string[], 
  signal?: AbortSignal
): Promise<Map<string, number>> {
  const apiKey = extractAlchemyApiKey(apiKeyOrRpc);
  if (!apiKey) {
    throw new Error("Alchemy API key not found. Provide a valid key or RPC URL with /v2/<key>.");
  }

  const endpoint = `https://api.g.alchemy.com/prices/v1/${apiKey}/tokens/by-address`;
  const chunks = (a: string[], n = 25) => 
    Array.from({length: Math.ceil(a.length/n)}, (_,i) => a.slice(i*n, (i+1)*n));
  
  const out = new Map<string, number>();  // CHECKSUMMED contract -> price (USD)
  
  for (const group of chunks(contracts, 25)) {
    try {
      const body = {
        addresses: group.map(a => ({ network: "eth-mainnet", address: getAddress(a) })),
        currency: "usd"
      };
      
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal
      });
      
      if (!res.ok) {
        console.warn(`Prices API returned ${res.status} for batch`);
        continue;
      }
      
      const data = await res.json();
      
      // Attach prices; handle string or number values
      for (const item of (data?.data ?? [])) {
        try {
          const addrKey = getAddress(item.address);
          const usd = Array.isArray(item.prices) 
            ? item.prices.find((p: any) => String(p.currency).toLowerCase() === "usd") 
            : null;
          const v = usd?.value !== undefined ? Number(usd.value) : NaN;
          if (Number.isFinite(v) && v > 0) {
            out.set(addrKey, v);
          }
        } catch {
          // ignore bad rows
        }
        
        // Log any item errors
        if (item.error) {
          console.warn('Price API error for item:', item.error);
        }
      }
    } catch (error) {
      console.warn('Failed to fetch prices for batch:', error);
      // Continue with other batches
    }
  }
  
  return out;
}

export function collectUniqueContracts(scanResults: any[]): string[] {
  const allContracts = Array.from(new Set(
    scanResults.flatMap(r => (r.tokens ?? []).map((t: any) => {
      try { 
        return getAddress(t.contractAddress); 
      } catch { 
        return null; 
      }
    })).filter(Boolean) as string[]
  ));
  
  return allContracts;
}

export function attachPrices(results: any[], priceMap: Map<string, number>) {
  for (const r of results) {
    const toks = Array.isArray(r.tokens) ? r.tokens : [];
    r.tokens = toks.map((t: any) => {
      let key: string;
      try { 
        key = getAddress(t.contractAddress); 
      } catch { 
        return null; 
      }
      
      const price = priceMap.get(key) ?? null;
      
      // amount for display; do NOT require amount>0 to keep priced dust
      let amount = 0;
      try { 
        amount = Number(formatUnits(t.tokenBalance, t.decimals || 18)); 
      } catch {
        amount = 0;
      }
      
      const valueUsd = (price != null && Number.isFinite(amount)) ? price * amount : null;
      
      return {
        ...t,
        priceUsd: price,
        amount,
        valueUsd
      };
    })
    .filter(Boolean)
    // keep ONLY tokens that have a valid price
    .filter((t: any) => typeof t.priceUsd === 'number' && t.priceUsd > 0);
  }
  
  return results;
}

// Quick test function for known tokens
export async function testKnownTokenPrices(apiKeyOrRpc: string): Promise<void> {
  const knownTokens = [
    '0xdAC17F958D2ee523a2206206994597C13D831ec7', // USDT
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48'  // USDC
  ];
  
  try {
    const priceMap = await fetchPricesByAddress(apiKeyOrRpc, knownTokens);
    console.log('Test price results:', Object.fromEntries(priceMap));
  } catch (error) {
    console.error('Test price fetch failed:', error);
  }
}