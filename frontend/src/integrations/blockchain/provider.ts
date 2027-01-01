import { BrowserProvider, JsonRpcProvider, type Signer } from 'ethers';
import { BLOCKCHAIN_NETWORK_CONFIG } from './config';

interface Eip1193Provider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

/**
 * Returns a read-only JSON-RPC provider if VITE_RPC_URL is configured.
 */
export function getReadOnlyProvider(): JsonRpcProvider | null {
  if (!BLOCKCHAIN_NETWORK_CONFIG.rpcUrl || BLOCKCHAIN_NETWORK_CONFIG.rpcUrl.includes('PLACEHOLDER')) {
    return null;
  }
  return new JsonRpcProvider(BLOCKCHAIN_NETWORK_CONFIG.rpcUrl, {
    chainId: BLOCKCHAIN_NETWORK_CONFIG.chainId,
    name: BLOCKCHAIN_NETWORK_CONFIG.chainName,
  });
}

/**
 * Connects to an injected EIP-1193 browser wallet (e.g., MetaMask) when available.
 */
export async function getBrowserWalletConnection(): Promise<{
  provider: BrowserProvider;
  signer: Signer;
  address: string;
  chainId: number;
}> {
  if (typeof window === 'undefined' || !window.ethereum) {
    throw new Error(
      'No browser wallet detected. Install MetaMask or connect a Web3 wallet to sign on-chain transactions.'
    );
  }

  const provider = new BrowserProvider(window.ethereum as never);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();

  return {
    provider,
    signer,
    address,
    chainId: Number(network.chainId),
  };
}
