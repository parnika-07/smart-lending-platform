import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  type ApiEnvelope,
} from '../config/apiConfig';
import { INITIAL_TRANSACTIONS } from '../data/mockData';
import type { Transaction, TransactionStatus, TransactionType } from '../types';

const delay = (ms = 100) => new Promise((resolve) => setTimeout(resolve, ms));

interface BackendTransactionDto {
  id: number;
  applicationReference: string;
  borrowerName: string;
  transactionType: TransactionType;
  amount: number | null;
  transactionHash: string | null;
  blockchainStatus: string;
  initiatedBy: string;
  notes: string;
  failureReason: string | null;
  createdAt: string;
}

function mapTxStatus(chainStatus: string): TransactionStatus {
  if (chainStatus === 'FAILED' || chainStatus === 'REVERTED') return 'FAILED';
  if (chainStatus === 'PENDING') return 'PENDING';
  return 'SUCCESS';
}

export const transactionService = {
  async getAllTransactions(): Promise<Transaction[]> {
    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.get<ApiEnvelope<BackendTransactionDto[]>>(
        API_ENDPOINTS.transactions.list
      );
      return data.data.map((tx) => ({
        id: `TX-${tx.id}`,
        applicationId: tx.applicationReference,
        borrowerName: tx.borrowerName,
        type: tx.transactionType,
        amount: tx.amount !== null ? Number(tx.amount) : null,
        transactionHash: tx.transactionHash ?? 'PENDING_CONTRACT_CONFIG',
        timestamp: tx.createdAt,
        status: mapTxStatus(tx.blockchainStatus),
        isDemoRecord: tx.blockchainStatus !== 'CONFIRMED',
        initiatedBy: tx.initiatedBy,
        notes: tx.notes,
        failureReason: tx.failureReason ?? undefined,
      }));
    }
    await delay();
    return structuredClone(INITIAL_TRANSACTIONS);
  },

  async getTransactionById(txId: string): Promise<Transaction | null> {
    const all = await this.getAllTransactions();
    return all.find((tx) => tx.id === txId) ?? null;
  },
};
