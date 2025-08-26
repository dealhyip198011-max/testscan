import { SCAN } from './speed';

export function createAdaptivePool(start = SCAN.CONCURRENCY_START, max = SCAN.CONCURRENCY_MAX) {
  let limit = start, inflight = 0, okSince = Date.now();
  const q: Array<() => void> = [];

  function schedule<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise(async (resolve, reject) => {
      const start = () => (async () => {
        inflight++;
        try { resolve(await fn()); }
        catch (e) { reject(e); }
        finally {
          inflight--;
          const n = q.shift(); if (n) n();
        }
      })();
      if (inflight >= limit) q.push(start); else start();
    });
  }

  function throttleDown() {
    limit = Math.max(1, limit - SCAN.LOWER_STEP);
    okSince = Date.now(); // reset growth window
  }

  function maybeRaise() {
    if (Date.now() - okSince > SCAN.RAISE_INTERVAL_MS)
      limit = Math.min(max, limit + SCAN.RAISE_STEP), okSince = Date.now();
  }

  return { schedule, throttleDown, maybeRaise, getLimit: () => limit };
}