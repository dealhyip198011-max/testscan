import React, { useState, useMemo } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
  getFilteredRowModel,
} from '@tanstack/react-table';
import { WalletResult, TokenMetadata } from '../types';
import { formatBalance, copyToClipboard, getTokenDisplayName, shortenAddress } from '../utils/format';
import { maskPrivateKey } from '../lib/keys';

interface BalanceTableProps {
  results: WalletResult[];
  tokenContracts: string[];
  getTokenMetadata: (contract: string) => TokenMetadata | undefined;
  onRemoveColumn: (contract: string) => void;
  removedColumns: string[];
  onRestoreColumn: (contract: string) => void;
  onRestoreAllColumns: () => void;
}

const columnHelper = createColumnHelper<WalletResult>();

export function BalanceTable({
  results,
  tokenContracts,
  getTokenMetadata,
  onRemoveColumn,
  removedColumns,
  onRestoreColumn,
  onRestoreAllColumns,
}: BalanceTableProps) {
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [showPrivateKeys, setShowPrivateKeys] = useState(false);
  const [globalFilter, setGlobalFilter] = useState('');
  const [showOnlyWithTokens, setShowOnlyWithTokens] = useState(false);

  const selectRowsByToken = (contract: string) => {
    const rowsWithToken = new Set<number>();
    results.forEach((result, idx) => {
      const hasToken = result.tokens.some(t => 
        t.contractAddress === contract && t.tokenBalance && t.tokenBalance !== '0x0'
      );
      if (hasToken) rowsWithToken.add(idx);
    });
    setSelectedRows(rowsWithToken);
  };

  const copySelectedPrivateKeys = async () => {
    const selectedKeys = Array.from(selectedRows)
      .map(idx => results[idx]?.privateKey)
      .filter(Boolean);
    if (selectedKeys.length > 0) {
      await copyToClipboard(selectedKeys.join('\n'));
    }
  };

  const exportCSV = () => {
    if (results.length === 0) return;

    const headers = ['privateKey', 'address', ...tokenContracts.flatMap(contract => {
      const meta = getTokenMetadata(contract);
      const symbol = meta?.symbol || shortenAddress(contract);
      return [`${symbol}_balance`, `${symbol}_price_usd`, `${symbol}_value_usd`];
    })];

    const rows = results.map(result => {
      const row = [result.privateKey, result.address];
      tokenContracts.forEach(contract => {
        const token = result.tokens.find(t => t.contractAddress === contract);
        const meta = getTokenMetadata(contract);
        const balance = token ? formatBalance(token.tokenBalance, meta?.decimals || 18) : '0';
        const price = token?.priceUsd?.toFixed(6) || '0';
        const value = token?.valueUsd?.toFixed(2) || '0';
        row.push(balance, price, value);
      });
      return row;
    });

    const csvContent = [headers, ...rows].map(row => 
      row.map(cell => `"${cell}"`).join(',')
    ).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `token-balances-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = useMemo(() => {
    const baseColumns = [
      columnHelper.display({
        id: 'select',
        header: ({ table }) => (
          <input
            type="checkbox"
            checked={table.getIsAllRowsSelected()}
            onChange={table.getToggleAllRowsSelectedHandler()}
            className="rounded border-gray-300"
          />
        ),
        cell: ({ row }) => (
          <input
            type="checkbox"
            checked={selectedRows.has(row.index)}
            onChange={(e) => {
              const newSelected = new Set(selectedRows);
              if (e.target.checked) {
                newSelected.add(row.index);
              } else {
                newSelected.delete(row.index);
              }
              setSelectedRows(newSelected);
            }}
            className="rounded border-gray-300"
          />
        ),
      }),
      columnHelper.accessor('privateKey', {
        header: 'Private Key',
        cell: ({ getValue }) => {
          const pk = getValue();
          return (
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm">
                {showPrivateKeys ? pk : maskPrivateKey(pk)}
              </span>
              <button
                onClick={() => copyToClipboard(pk)}
                className="text-blue-600 hover:text-blue-800 text-xs"
                title="Copy private key"
              >
                📋
              </button>
            </div>
          );
        },
      }),
      columnHelper.accessor('address', {
        header: 'Address',
        cell: ({ getValue }) => {
          const address = getValue();
          return (
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm">{shortenAddress(address)}</span>
              <button
                onClick={() => copyToClipboard(address)}
                className="text-blue-600 hover:text-blue-800 text-xs"
                title="Copy address"
              >
                📋
              </button>
            </div>
          );
        },
      }),
    ];

    const tokenColumns = tokenContracts.map(contract => {
      const metadata = getTokenMetadata(contract);
      return columnHelper.display({
        id: contract,
        header: () => (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1 text-xs">
              <span className="font-medium">
                {getTokenDisplayName(contract, metadata)}
              </span>
            </div>
            <div className="text-xs text-gray-500 mb-1">
              <div>Balance</div>
              <div>Price USD</div>
              <div>Value USD</div>
            </div>
            <div className="flex gap-1">
              <button
                onClick={() => copyToClipboard(contract)}
                className="px-1 py-0.5 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                title="Copy contract address"
              >
                📋
              </button>
              <button
                onClick={() => selectRowsByToken(contract)}
                className="px-1 py-0.5 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200"
                title="Select rows with balance > 0"
              >
                Select
              </button>
              <button
                onClick={() => onRemoveColumn(contract)}
                className="px-1 py-0.5 text-xs bg-red-100 text-red-700 rounded hover:bg-red-200"
                title="Remove column"
              >
                ✖
              </button>
            </div>
          </div>
        ),
        cell: ({ row }) => {
          const result = row.original;
          const token = result.tokens.find(t => t.contractAddress === contract);
          if (!token || !token.tokenBalance || token.tokenBalance === '0x0') {
            return (
              <div className="text-gray-400 text-xs">
                <div>0</div>
                <div>$0</div>
                <div>$0</div>
              </div>
            );
          }
          
          const balance = formatBalance(token.tokenBalance, metadata?.decimals || 18);
          const price = token.priceUsd ? `$${token.priceUsd.toFixed(6)}` : '$0';
          const value = token.valueUsd ? `$${token.valueUsd.toFixed(2)}` : '$0';
          
          return (
            <div className="font-mono text-xs">
              <div className="font-semibold">{balance}</div>
              <div className="text-green-600">{price}</div>
              <div className="text-blue-600 font-medium">{value}</div>
            </div>
          );
        },
      });
    });

    return [...baseColumns, ...tokenColumns];
  }, [tokenContracts, getTokenMetadata, selectedRows, showPrivateKeys, selectRowsByToken, onRemoveColumn]);

  const filteredData = useMemo(() => {
    let filtered = results;
    
    if (showOnlyWithTokens) {
      filtered = filtered.filter(result => 
        result.tokens.some(token => token.tokenBalance && token.tokenBalance !== '0x0')
      );
    }

    return filtered;
  }, [results, showOnlyWithTokens]);

  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      globalFilter,
    },
    onGlobalFilterChange: setGlobalFilter,
  });

  if (results.length === 0) return null;

  return (
    <div className="bg-white rounded-lg shadow-md">
      {/* Table Controls */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex flex-wrap items-center gap-4 mb-4">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder="Search addresses..."
              className="px-3 py-1 border border-gray-300 rounded-md text-sm"
            />
          </div>
          
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showOnlyWithTokens}
              onChange={(e) => setShowOnlyWithTokens(e.target.checked)}
              className="rounded border-gray-300"
            />
            Show only rows with tokens
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPrivateKeys}
              onChange={(e) => setShowPrivateKeys(e.target.checked)}
              className="rounded border-gray-300"
            />
            Show unmasked private keys
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={copySelectedPrivateKeys}
            disabled={selectedRows.size === 0}
            className="px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 text-sm"
          >
            Copy Selected Private Keys ({selectedRows.size})
          </button>
          
          <button
            onClick={() => setSelectedRows(new Set())}
            disabled={selectedRows.size === 0}
            className="px-3 py-1 bg-gray-600 text-white rounded-md hover:bg-gray-700 disabled:bg-gray-400 text-sm"
          >
            Deselect All
          </button>

          <button
            onClick={exportCSV}
            className="px-3 py-1 bg-green-600 text-white rounded-md hover:bg-green-700 text-sm"
          >
            Export CSV
          </button>

          {removedColumns.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                onClick={onRestoreAllColumns}
                className="px-3 py-1 bg-purple-600 text-white rounded-md hover:bg-purple-700 text-sm"
              >
                Restore All Columns
              </button>
              <span className="text-sm text-gray-500">
                {removedColumns.length} hidden
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <th
                    key={header.id}
                    className="px-4 py-3 text-left font-medium text-gray-900 border-b border-gray-200"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-200">
            {table.getRowModel().rows.map(row => (
              <tr
                key={row.id}
                className={`hover:bg-gray-50 ${
                  selectedRows.has(row.index) ? 'bg-blue-50' : ''
                }`}
              >
                {row.getVisibleCells().map(cell => (
                  <td key={cell.id} className="px-4 py-3 whitespace-nowrap">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredData.length === 0 && (
        <div className="p-8 text-center text-gray-500">
          No results found
        </div>
      )}
    </div>
  );
}