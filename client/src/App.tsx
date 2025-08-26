import React from 'react';
import { useScanner } from './hooks/useScanner';
import { ConfigPanel } from './components/ConfigPanel';
import { ProgressPanel } from './components/ProgressPanel';
import { BalanceTable } from './components/BalanceTable';

function App() {
  const {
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
    getVisibleTokenContracts,
    getTokenMetadata,
  } = useScanner();

  const visibleTokenContracts = getVisibleTokenContracts();

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="container mx-auto px-4 py-8">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            ETH Token Scanner (Client-side)
          </h1>
          <p className="text-gray-600">
            Scan Ethereum token balances from private keys. All processing happens in your browser.
          </p>
        </header>

        <ConfigPanel
          rpcUrl={rpcUrl}
          onRpcUrlChange={saveRpcUrl}
          onScan={scanWallets}
          onClear={clear}
          isScanning={isScanning}
          onStop={stopScan}
          exceptionContracts={prefs.exceptionContracts}
          onSaveExceptions={saveExceptionsFromText}
          onClearExceptions={clearExceptions}
        />

        <ProgressPanel
          isScanning={isScanning}
          stats={stats}
          progress={progress}
          error={error}
        />

        {results.length > 0 && (
          <BalanceTable
            results={results}
            tokenContracts={visibleTokenContracts}
            getTokenMetadata={getTokenMetadata}
            onRemoveColumn={removeColumn}
            removedColumns={prefs.removedTokenColumns}
            onRestoreColumn={restoreColumn}
            onRestoreAllColumns={restoreAllColumns}
          />
        )}
      </div>
    </div>
  );
}

export default App;