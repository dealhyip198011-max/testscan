import { Wallet } from 'ethers';

export function validateAndDeriveWallets(privateKeys: string[]): { privateKey: string; address: string; error?: string }[] {
  return privateKeys.map(pk => {
    try {
      const cleanKey = pk.trim();
      if (!cleanKey) return { privateKey: pk, address: '', error: 'Empty key' };
      
      const wallet = new Wallet(cleanKey);
      return { privateKey: cleanKey, address: wallet.address };
    } catch (error) {
      return { privateKey: pk, address: '', error: 'Invalid private key' };
    }
  });
}

export function maskPrivateKey(privateKey: string): string {
  if (!privateKey || privateKey.length < 8) return privateKey;
  return `0x${privateKey.slice(2, 5)}...${privateKey.slice(-3)}`;
}