import { SCAN } from './speed';

export async function withRetry<T>(fn: () => Promise<T>, onThrottle: () => void) {
  for (let i = 0; i <= SCAN.BACKOFFS_MS.length; i++) {
    try { return await fn(); }
    catch (e: any) {
      const code = e?.status || e?.code;
      if (code === 429 || code === 503 || code === 504) {
        onThrottle();
        const d = SCAN.BACKOFFS_MS[Math.min(i, SCAN.BACKOFFS_MS.length - 1)];
        await new Promise(r => setTimeout(r, d));
        continue;
      }
      throw e;
    }
  }
  return await fn();
}