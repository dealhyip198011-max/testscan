import { useState, useCallback, useRef } from 'react';
import { getAddress, formatUnits } from 'ethers';
import { WalletResult, ScannerPrefs, ScanStats, TokenMetadata } from '../types';
import { validateAndDeriveWallets } from '../lib/keys';
import { scanManyAddresses } from '../lib/scanBalances';
import { fetchMetadataBatched, metaCache } from '../lib/meta';
import { fetchPricesByAddress, collectUniqueContracts, attachPrices, testKnownTokenPrices } from '../lib/prices';
import { extractAlchemyApiKey, maskApiKey } from '../lib/alchemyKey';
import { parseContractList, isExcepted } from '../utils/format';
import { SCAN } from '../lib/speed';

const EXC_KEY = 'exceptionContracts';
const RMV_KEY = 'removedTokenColumns';
const RPC_KEY = 'rpcUrl';

export function useScanner() {
  const [results, setResults] = useState<WalletResult[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [stats, setStats] = useState<ScanStats>({ reqCounter: 0, retried: 0, concurrency: 0 });
  const [error, setError] = useState<string>('');
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  
  const abortRef = useRef<AbortController>();
  const updateBuffer = useRef<WalletResult[]>([]);
  const updateTimer = useRef<NodeJS.Timeout>();

  // Load preferences from localStorage
  const [prefs, setPrefs] = useState<ScannerPrefs>(() => ({
    exceptionContracts: JSON.parse(localStorage.getItem(EXC_KEY) || '[]'),
    removedTokenColumns: JSON.parse(localStorage.getItem(RMV_KEY) || '[]'),
  }));

  const [rpcUrl, setRpcUrl] = useState(() => localStorage.getItem(RPC_KEY) || '');

  const saveRpcUrl = useCallback((url: string) => {
    localStorage.setItem(RPC_KEY, url);
    setRpcUrl(url);
  }, []);

  const saveExceptionsFromText = useCallback((text: string) => {
    const parsed = parseContractList(text);
    localStorage.setItem(EXC_KEY, JSON.stringify(parsed));
    setPrefs(p => ({ ...p, exceptionContracts: parsed }));
  }, []);

  const clearExceptions = useCallback(() => {
    localStorage.removeItem(EXC_KEY);
    setPrefs(p => ({ ...p, exceptionContracts: [] }));
  }, []);

  const removeColumn = useCallback((contract: string) => {
    const chk = getAddress(contract);
    setPrefs(p => {
      const next = Array.from(new Set([...p.removedTokenColumns, chk]));
      localStorage.setItem(RMV_KEY, JSON.stringify(next));
      return { ...p, removedTokenColumns: next };
    });
  }, []);

  const restoreColumn = useCallback((contract: string) => {
    const chk = getAddress(contract);
    setPrefs(p => {
      const next = p.removedTokenColumns.filter(x => x !== chk);
      localStorage.setItem(RMV_KEY, JSON.stringify(next));
      return { ...p, removedTokenColumns: next };
    });
  }, []);

  const restoreAllColumns = useCallback(() => {
    localStorage.removeItem(RMV_KEY);
    setPrefs(p => ({ ...p, removedTokenColumns: [] }));
  }, []);

  // Debounced UI updates
  const flushUpdates = useCallback(() => {
    if (updateBuffer.current.length > 0) {
      setResults([...updateBuffer.current]);
      setProgress({ current: updateBuffer.current.length, total: updateBuffer.current.length });
    }
  }, []);

  const scheduleUpdate = useCallback((newResults: WalletResult[]) => {
    updateBuffer.current = newResults;
    if (updateTimer.current) clearTimeout(updateTimer.current);
    updateTimer.current = setTimeout(flushUpdates, SCAN.UI_FLUSH_MS);
  }, [flushUpdates]);

  const scanWallets = useCallback(async (privateKeysText: string) => {
    if (!rpcUrl) {
      setError('Please enter RPC URL / API key');
      return;
    }

    // Validate API key extraction
    const apiKey = extractAlchemyApiKey(rpcUrl);
    if (!apiKey) {
      setError('Couldn\'t parse Prices API key—paste a valid RPC URL or key.');
      return;
    }

    setIsScanning(true);
    setError('');
    setResults([]);
    setStats({ reqCounter: 0, retried: 0, concurrency: 0 });
    updateBuffer.current = [];

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      // Parse and validate private keys
      const privateKeys = privateKeysText.split('\n').map(k => k.trim()).filter(Boolean);
      const wallets = validateAndDeriveWallets(privateKeys);
      const validWallets = wallets.filter(w => !w.error);
      const invalidWallets = wallets.filter(w => w.error);

      if (validWallets.length === 0) {
        setError('No valid private keys found');
        return;
      }

      // Initial results with invalid keys
      const initialResults: WalletResult[] = [
        ...invalidWallets.map(w => ({ ...w, tokens: [], error: w.error })),
        ...validWallets.map(w => ({ ...w, tokens: [] }))
      ];
      scheduleUpdate(initialResults);

      // Scan balances
      const addresses = validWallets.map(w => w.address);
      const scanResult = await scanManyAddresses(rpcUrl, addresses, abort.signal, (s) => {
        setStats(prev => ({ ...prev, ...s }));
      });

      // Process results and build token list
      const walletResults: WalletResult[] = [...invalidWallets.map(w => ({ ...w, tokens: [], error: w.error }))];
      const allTokenContracts = new Set<string>();

      scanResult.pending.forEach((page, idx) => {
        const wallet = validWallets[idx];
        const tokens = page.chunks.filter(t => t.tokenBalance && t.tokenBalance !== '0x0');
        tokens.forEach(t => allTokenContracts.add(t.contractAddress));
        walletResults.push({ ...wallet, tokens });
      });

      // Apply exceptions filter
      const exceptionsSet = new Set(prefs.exceptionContracts);
      const filteredContracts = Array.from(allTokenContracts).filter(c => !isExcepted(c, exceptionsSet));

      // Fetch metadata for discovered tokens
      if (filteredContracts.length > 0) {
        await fetchMetadataBatched(rpcUrl, filteredContracts, abort.signal);
      }

      // Fetch prices and attach to tokens
      let pricedResults = walletResults;
      if (filteredContracts.length > 0) {
        try {
          // Test known tokens first for debugging
          await testKnownTokenPrices(rpcUrl);
          
          const priceMap = await fetchPricesByAddress(rpcUrl, filteredContracts, abort.signal);
          
          // Use the improved attachPrices function
          const resultsWithMetadata = walletResults.map(result => ({
            ...result,
            tokens: result.tokens.map(token => ({
              ...token,
              decimals: metaCache.get(token.contractAddress)?.decimals || 18
            }))
          }));
          
          pricedResults = attachPrices(resultsWithMetadata, priceMap);

          const maskedKey = maskApiKey(extractAlchemyApiKey(rpcUrl) || '');
          setStats(prev => ({ 
            ...prev, 
            pricesAttached: priceMap.size,
            totalContracts: filteredContracts.length,
            maskedApiKey: maskedKey,
            priceEndpoint: `https://api.g.alchemy.com/prices/v1/${maskedKey}/tokens/by-address`
          }));
        } catch (priceError) {
          console.warn('Failed to fetch prices:', priceError);
          // Continue with unpricedResults if price fetching fails
        }
      }

      scheduleUpdate(pricedResults);

    } catch (err: any) {
      if (!abort.signal.aborted) {
        setError(err.message || 'Scan failed');
      }
    } finally {
      setIsScanning(false);
      flushUpdates();
    }
  }, [rpcUrl, prefs.exceptionContracts, scheduleUpdate, flushUpdates]);

  const stopScan = useCallback(() => {
    abortRef.current?.abort();
    setIsScanning(false);
  }, []);

  const clear = useCallback(() => {
    setResults([]);
    setError('');
    setStats({ reqCounter: 0, retried: 0, concurrency: 0 });
    setProgress({ current: 0, total: 0 });
  }, []);

  // Get all unique token contracts from results
  const getAllTokenContracts = useCallback(() => {
    const contracts = new Set<string>();
    results.forEach(result => {
      result.tokens.forEach(token => contracts.add(token.contractAddress));
    });
    return Array.from(contracts);
  }, [results]);

  // Get filtered contracts (excluding exceptions and applying column removal)
  const getVisibleTokenContracts = useCallback(() => {
    const allContracts = getAllTokenContracts();
    const exceptionsSet = new Set(prefs.exceptionContracts);
    const removedSet = new Set(prefs.removedTokenColumns);
    
    return allContracts.filter(c => 
      !isExcepted(c, exceptionsSet) && 
      !removedSet.has(getAddress(c))
    );
  }, [getAllTokenContracts, prefs.exceptionContracts, prefs.removedTokenColumns]);

  const getTokenMetadata = useCallback((contract: string): TokenMetadata | undefined => {
    return metaCache.get(contract);
  }, []);

  return {
    results,
    isScanning,
    stats,
    error,
    progress,
    prefs,
    rpcUrl,
    saveRpcUrl,
    saveExceptionsFromText,
    clearExceptions,
    removeColumn,
    restoreColumn,
    restoreAllColumns,
    scanWallets,
    stopScan,
    clear,
    getAllTokenContracts,
    getVisibleTokenContracts,
    getTokenMetadata,
  };
}