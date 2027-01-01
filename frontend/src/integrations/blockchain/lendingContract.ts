import { Contract, type ContractTransactionReceipt, type Signer } from 'ethers';
import { LENDING_CONTRACT_ABI } from './abi';
import {
  BLOCKCHAIN_NETWORK_CONFIG,
  LENDING_CONTRACT_ADDRESS,
  isContractConfigured,
} from './config';
import { getBrowserWalletConnection, getReadOnlyProvider } from './provider';

export interface BlockchainCallPlaceholderResult {
  mode: 'DEMO_PLACEHOLDER' | 'ON_CHAIN';
  contractConfigured: boolean;
  networkName: string;
  contractAddress: string | null;
  txHash: string | null;
  message: string;
  receipt?: ContractTransactionReceipt | null;
}

export interface ContractEventSubscription {
  unsubscribe: () => void;
  isPlaceholder: boolean;
}

/**
 * Instantiates an ethers.js Contract instance once ABI and address are configured.
 */
export function getLendingContractInstance(signerOrProvider: Signer | ReturnType<typeof getReadOnlyProvider>): Contract {
  if (!isContractConfigured()) {
    throw new Error(
      'Smart contract is not yet configured. Provide VITE_LENDING_CONTRACT_ADDRESS and LENDING_CONTRACT_ABI.'
    );
  }
  if (!signerOrProvider) {
    throw new Error('No Ethereum provider or signer available.');
  }
  return new Contract(LENDING_CONTRACT_ADDRESS, LENDING_CONTRACT_ABI, signerOrProvider);
}

/**
 * Prepared placeholder for on-chain loan approval / rejection recording.
 * Replace the placeholder return once your Solidity contract methods are finalized.
 */
export async function submitDecisionOnChain(params: {
  applicationId: string;
  decision: 'APPROVED' | 'REJECTED';
  reason: string;
}): Promise<BlockchainCallPlaceholderResult> {
  if (!isContractConfigured()) {
    return {
      mode: 'DEMO_PLACEHOLDER',
      contractConfigured: false,
      networkName: BLOCKCHAIN_NETWORK_CONFIG.chainName,
      contractAddress: null,
      txHash: null,
      message: `Placeholder mode: ${params.decision} for ${params.applicationId} recorded locally. Configure contract ABI and address for on-chain execution.`,
    };
  }

  const { signer } = await getBrowserWalletConnection();
  const contract = getLendingContractInstance(signer);
  // TODO: Replace method name & arguments with your deployed Solidity contract signature:
  // const tx = params.decision === 'APPROVED'
  //   ? await contract.approveLoan(params.applicationId, params.reason)
  //   : await contract.rejectLoan(params.applicationId, params.reason);
  // const receipt = await tx.wait();
  void contract;
  return {
    mode: 'DEMO_PLACEHOLDER',
    contractConfigured: true,
    networkName: BLOCKCHAIN_NETWORK_CONFIG.chainName,
    contractAddress: LENDING_CONTRACT_ADDRESS,
    txHash: null,
    message: 'Contract address and ABI loaded; map contract method signature in lendingContract.ts.',
  };
}

/**
 * Prepared placeholder for smart-contract loan disbursement.
 */
export async function disburseLoanOnChain(params: {
  applicationId: string;
  amount: number;
}): Promise<BlockchainCallPlaceholderResult> {
  if (!isContractConfigured()) {
    return {
      mode: 'DEMO_PLACEHOLDER',
      contractConfigured: false,
      networkName: BLOCKCHAIN_NETWORK_CONFIG.chainName,
      contractAddress: null,
      txHash: null,
      message: `Placeholder mode: Disbursement of ₹${params.amount.toLocaleString('en-IN')} for ${params.applicationId} simulated locally.`,
    };
  }

  const { signer } = await getBrowserWalletConnection();
  const contract = getLendingContractInstance(signer);
  // TODO: Map to deployed smart contract method, e.g.:
  // const tx = await contract.disburseLoan(params.applicationId, parseUnits(String(params.amount), 6));
  // const receipt = await tx.wait();
  void contract;
  return {
    mode: 'DEMO_PLACEHOLDER',
    contractConfigured: true,
    networkName: BLOCKCHAIN_NETWORK_CONFIG.chainName,
    contractAddress: LENDING_CONTRACT_ADDRESS,
    txHash: null,
    message: 'Contract configured; implement disburseLoan contract method call in lendingContract.ts.',
  };
}

/**
 * Prepared placeholder for on-chain repayment settlement.
 */
export async function recordRepaymentOnChain(params: {
  applicationId: string;
  amount: number;
}): Promise<BlockchainCallPlaceholderResult> {
  if (!isContractConfigured()) {
    return {
      mode: 'DEMO_PLACEHOLDER',
      contractConfigured: false,
      networkName: BLOCKCHAIN_NETWORK_CONFIG.chainName,
      contractAddress: null,
      txHash: null,
      message: `Placeholder mode: Repayment of ₹${params.amount.toLocaleString('en-IN')} for ${params.applicationId} recorded locally.`,
    };
  }

  const { signer } = await getBrowserWalletConnection();
  const contract = getLendingContractInstance(signer);
  // TODO: Map to deployed smart contract method, e.g.:
  // const tx = await contract.recordRepayment(params.applicationId, parseUnits(String(params.amount), 6));
  // const receipt = await tx.wait();
  void contract;
  return {
    mode: 'DEMO_PLACEHOLDER',
    contractConfigured: true,
    networkName: BLOCKCHAIN_NETWORK_CONFIG.chainName,
    contractAddress: LENDING_CONTRACT_ADDRESS,
    txHash: null,
    message: 'Contract configured; implement recordRepayment contract method call in lendingContract.ts.',
  };
}

/**
 * Prepared event listener registration for smart contract events
 * (LoanApproved, LoanRejected, LoanDisbursed, RepaymentRecorded).
 */
export function subscribeToLendingContractEvents(
  onEvent: (eventName: string, payload: unknown) => void
): ContractEventSubscription {
  const provider = getReadOnlyProvider();
  if (!isContractConfigured() || !provider) {
    return {
      isPlaceholder: true,
      unsubscribe: () => {},
    };
  }

  const contract = getLendingContractInstance(provider);
  const events = ['LoanApproved', 'LoanRejected', 'LoanDisbursed', 'RepaymentRecorded'];
  events.forEach((eventName) => {
    contract.on(eventName, (...args: unknown[]) => {
      onEvent(eventName, args);
    });
  });

  return {
    isPlaceholder: false,
    unsubscribe: () => {
      events.forEach((eventName) => {
        contract.removeAllListeners(eventName);
      });
    },
  };
}
