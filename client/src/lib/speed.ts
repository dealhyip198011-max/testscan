export const SCAN = {
  CONCURRENCY_START: 24,      // initial concurrent tasks
  CONCURRENCY_MAX: 60,        // upper bound we can auto-raise to
  BATCH_SIZE_BAL: 25,         // addresses per JSON-RPC POST for balances
  META_BATCH_SIZE: 100,       // contracts per POST for metadata
  BACKOFFS_MS: [200, 400, 800, 1600, 3000, 5000],
  RAISE_INTERVAL_MS: 10000,   // if no throttle for this long, +1 concurrency
  RAISE_STEP: 1,
  LOWER_STEP: 3,              // on 429/503/504, -3 concurrency (min 1)
  UI_FLUSH_MS: 200,           // debounce UI state updates
};