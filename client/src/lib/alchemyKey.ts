export function extractAlchemyApiKey(input: string): string | null {
  if (!input) return null;
  const first = input.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean)[0] || '';
  // If it's an RPC URL, capture the part after /v2/
  const m = first.match(/alchemy\.com\/v2\/([^\/\s]+)/i);
  if (m) return m[1];
  // Otherwise assume it's already a key
  // Basic sanity: keys are usually >= 8 chars
  return first.length >= 8 ? first : null;
}

export function maskApiKey(key: string): string {
  if (!key || key.length < 6) return key;
  return `${key.slice(0, 3)}...${key.slice(-3)}`;
}