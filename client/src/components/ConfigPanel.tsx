import React, { useState } from 'react';
import { copyToClipboard } from '../utils/format';

interface ConfigPanelProps {
  rpcUrl: string;
  onRpcUrlChange: (url: string) => void;
  onScan: (privateKeys: string) => void;
  onClear: () => void;
  isScanning: boolean;
  onStop: () => void;
  exceptionContracts: string[];
  onSaveExceptions: (text: string) => void;
  onClearExceptions: () => void;
}

export function ConfigPanel({
  rpcUrl,
  onRpcUrlChange,
  onScan,
  onClear,
  isScanning,
  onStop,
  exceptionContracts,
  onSaveExceptions,
  onClearExceptions,
}: ConfigPanelProps) {
  const [privateKeysText, setPrivateKeysText] = useState('');
  const [exceptionsText, setExceptionsText] = useState(exceptionContracts.join('\n'));

  const handleScan = () => {
    if (privateKeysText.trim()) {
      onScan(privateKeysText);
    }
  };

  const handleSaveExceptions = () => {
    onSaveExceptions(exceptionsText);
  };

  const handleCopyExceptions = () => {
    copyToClipboard(exceptionContracts.join('\n'));
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow-md mb-6">
      <div className="mb-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 mb-4">
          <p className="text-yellow-800 text-sm font-medium">
            ⚠️ Security Warning: Do not use real private keys. Keys are processed only in your browser and never sent to any server.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column - Main Config */}
        <div className="space-y-4">
          <div>
            <label htmlFor="rpc-url" className="block text-sm font-medium text-gray-700 mb-2">
              Alchemy API Key / RPC URL
            </label>
            <input
              id="rpc-url"
              type="text"
              value={rpcUrl}
              onChange={(e) => onRpcUrlChange(e.target.value)}
              placeholder="https://eth-mainnet.alchemyapi.io/v2/YOUR_API_KEY"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">
              Multiple endpoints can be separated by newlines/commas for round-robin
            </p>
          </div>

          <div>
            <label htmlFor="private-keys" className="block text-sm font-medium text-gray-700 mb-2">
              Private Keys (one per line)
            </label>
            <textarea
              id="private-keys"
              value={privateKeysText}
              onChange={(e) => setPrivateKeysText(e.target.value)}
              placeholder="0x1234567890abcdef...&#10;0xfedcba0987654321...&#10;..."
              rows={8}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
            />
          </div>

          <div className="flex gap-3">
            {!isScanning ? (
              <button
                onClick={handleScan}
                disabled={!rpcUrl || !privateKeysText.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-medium"
              >
                Check Balances
              </button>
            ) : (
              <button
                onClick={onStop}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 font-medium"
              >
                Stop Scan
              </button>
            )}
            <button
              onClick={onClear}
              className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 font-medium"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Right Column - Exception Contracts */}
        <div className="space-y-4">
          <div>
            <label htmlFor="exceptions" className="block text-sm font-medium text-gray-700 mb-2">
              Exception Token Contracts (one per line)
              <span className="text-xs text-gray-500 ml-2">
                ({exceptionContracts.length} contracts in exception list)
              </span>
            </label>
            <textarea
              id="exceptions"
              value={exceptionsText}
              onChange={(e) => setExceptionsText(e.target.value)}
              placeholder="0x1234567890abcdef...&#10;0xfedcba0987654321...&#10;..."
              rows={6}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-mono text-sm"
            />
            <p className="text-xs text-gray-500 mt-1">
              Tokens whose contracts are in this list will be excluded from the table and CSV
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleSaveExceptions}
              className="px-3 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm font-medium"
            >
              Save
            </button>
            <button
              onClick={handleCopyExceptions}
              className="px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm font-medium"
            >
              Copy
            </button>
            <button
              onClick={onClearExceptions}
              className="px-3 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm font-medium"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}