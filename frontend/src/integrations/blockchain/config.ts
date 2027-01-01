/**
 * Blockchain Network & Smart Contract Configuration (Placeholder Layer)
 *
 * Instructions for Blockchain Teammate:
 * 1. Set VITE_LENDING_CONTRACT_ADDRESS in .env once deployed.
 * 2. Set VITE_CHAIN_ID, VITE_CHAIN_NAME, and VITE_RPC_URL for your target network.
 * 3. Paste the compiled contract ABI into src/integrations/blockchain/abi.ts.
 */

export interface BlockchainNetworkConfig {
  chainId: number;
  chainName: string;
  rpcUrl: string;
  blockExplorerUrl: string;
}

export const BLOCKCHAIN_NETWORK_CONFIG: BlockchainNetworkConfig = {
  chainId: Number(import.meta.env.VITE_CHAIN_ID || 11155111),
  chainName: import.meta.env.VITE_CHAIN_NAME || 'Sepolia Testnet',
  rpcUrl: import.meta.env.VITE_RPC_URL || '',
  blockExplorerUrl: import.meta.env.VITE_BLOCK_EXPLORER_URL || 'https://sepolia.etherscan.io',
};

/**
 * Intentionally empty until the smart contract teammate provides the deployed address.
 * Do NOT hardcode an unverified or invented contract address here.
 */
export const LENDING_CONTRACT_ADDRESS: string =
  import.meta.env.VITE_LENDING_CONTRACT_ADDRESS || '';

export function isContractConfigured(): boolean {
  return LENDING_CONTRACT_ADDRESS.trim().length > 0 && LENDING_CONTRACT_ABI.length > 0;
}

import { LENDING_CONTRACT_ABI } from './abi';
