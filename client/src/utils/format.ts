import { getAddress } from 'ethers';
import { TokenMetadata } from '../types';

export function formatBalance(balance: string, decimals: number): string {
  if (!balance || balance === '0') return '0';
  
  const num = BigInt(balance);
  const divisor = BigInt(10 ** decimals);
  const whole = num / divisor;
  const remainder = num % divisor;
  
  if (remainder === BigInt(0)) return whole.toString();
  
  const fractional = remainder.toString().padStart(decimals, '0');
  const trimmed = fractional.replace(/0+$/, '');
  const limited = trimmed.slice(0, 8); // limit to 8 decimals
  
  return limited ? `${whole}.${limited}` : whole.toString();
}

export function shortenAddress(addr: string): string {
  return `${addr.slice(0, 5)}...${addr.slice(-3)}`;
}

export function parseContractList(input: string): string[] {
  const raw = input.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
  const out: string[] = [];
  for (const x of raw) {
    try { out.push(getAddress(x)); } catch { /* skip invalid */ }
  }
  return Array.from(new Set(out)); // unique, checksummed
}

export function isExcepted(contract: string, exceptions: Set<string>): boolean {
  try { return exceptions.has(getAddress(contract)); } catch { return false; }
}

export function getTokenDisplayName(contract: string, metadata?: TokenMetadata): string {
  const name = metadata?.name || metadata?.symbol || 'Unknown';
  return `${name} · (${shortenAddress(contract)})`;
}

export async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    // Fallback for older browsers
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
  }
}