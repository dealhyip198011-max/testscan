import React from 'react';
import { ScanStats } from '../types';

interface ProgressPanelProps {
  isScanning: boolean;
  stats: ScanStats;
  progress: { current: number; total: number };
  error?: string;
}

export function ProgressPanel({ isScanning, stats, progress, error }: ProgressPanelProps) {
  if (!isScanning && !error && stats.reqCounter === 0) return null;

  const requestsPerSec = stats.reqCounter > 0 ? (stats.reqCounter / Math.max(1, Date.now() / 1000)) : 0;
  const addressesPerMin = progress.current > 0 ? (progress.current / Math.max(1, Date.now() / 60000)) : 0;

  return (
    <div className="bg-white p-4 rounded-lg shadow-md mb-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-3 mb-4">
          <p className="text-red-800 text-sm font-medium">Error: {error}</p>
        </div>
      )}

      {isScanning && (
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-gray-700">Scanning Progress</span>
            <span className="text-sm text-gray-500">
              {progress.current} / {progress.total || '?'} addresses
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{
                width: progress.total > 0 ? `${(progress.current / progress.total) * 100}%` : '0%'
              }}
            />
          </div>
        </div>
      )}

      {stats.priceEndpoint && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
          <p className="text-blue-800 text-sm">
            <span className="font-medium">Prices endpoint:</span> {stats.priceEndpoint}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-sm">
        <div className="text-center">
          <p className="text-gray-500">Requests</p>
          <p className="font-semibold text-lg">{stats.reqCounter}</p>
        </div>
        <div className="text-center">
          <p className="text-gray-500">Req/sec</p>
          <p className="font-semibold text-lg">{requestsPerSec.toFixed(1)}</p>
        </div>
        <div className="text-center">
          <p className="text-gray-500">Concurrency</p>
          <p className="font-semibold text-lg">{stats.concurrency}</p>
        </div>
        <div className="text-center">
          <p className="text-gray-500">Retries</p>
          <p className="font-semibold text-lg">{stats.retried}</p>
        </div>
        <div className="text-center">
          <p className="text-gray-500">Prices</p>
          <p className="font-semibold text-lg">{stats.pricesAttached || 0}/{stats.totalContracts || 0}</p>
        </div>
        <div className="text-center">
          <p className="text-gray-500">With Price</p>
          <p className="font-semibold text-lg text-green-600">
            {stats.pricesAttached ? Math.round((stats.pricesAttached / (stats.totalContracts || 1)) * 100) : 0}%
          </p>
        </div>
      </div>
    </div>
  );
}