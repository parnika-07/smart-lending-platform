import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  type ApiEnvelope,
} from '../config/apiConfig';
import { INITIAL_APPLICATIONS } from '../data/mockData';
import type { LoanApplication } from '../types';

const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms));

interface BackendLoanDto {
  id: number;
  applicationReference: string;
  borrowerId: number;
  borrowerName: string;
  requestedAmount: number;
  tenureMonths: number;
  proposedInterestRate: number;
  loanPurpose: string;
  applicationStatus: string;
  aiRiskCategory: 'LOW' | 'MEDIUM' | 'HIGH' | null;
  aiRiskScore: number | null;
  decision: {
    id: number;
    applicationReference: string;
    decision: 'APPROVED' | 'REJECTED';
    decisionReason: string;
    decisionTimestamp: string;
    lenderId: number;
    lenderName: string;
    blockchainTransactionHash: string | null;
  } | null;
  disbursement: {
    id: number;
    applicationReference: string;
    approvedAmount: number;
    disbursementStatus: 'NOT_DISBURSED' | 'PENDING' | 'DISBURSED' | 'FAILED';
    transactionHash: string | null;
    blockchainStatus: string;
    createdAt: string;
  } | null;
  createdAt: string;
}

function mapStatus(backendStatus: string): LoanApplication['status'] {
  if (backendStatus === 'REJECTED') return 'REJECTED';
  if (
    backendStatus === 'APPROVED' ||
    backendStatus === 'DISBURSED' ||
    backendStatus === 'ACTIVE' ||
    backendStatus === 'REPAID'
  ) {
    return 'APPROVED';
  }
  return 'PENDING';
}

function mapBackendLoan(item: BackendLoanDto): LoanApplication {
  return {
    id: item.applicationReference,
    borrowerId: `BRW-${item.borrowerId}`,
    borrowerName: item.borrowerName,
    requestedAmount: Number(item.requestedAmount),
    tenureMonths: item.tenureMonths,
    proposedInterestRate: Number(item.proposedInterestRate),
    purpose: item.loanPurpose,
    applicationDate: item.createdAt,
    aiRiskCategory: item.aiRiskCategory,
    aiRiskScore:
      item.aiRiskScore !== null
        ? Math.max(0, Math.min(1000, Math.round((1 - Number(item.aiRiskScore)) * 1000)))
        : null,
    status: mapStatus(item.applicationStatus),
    decision: item.decision
      ? {
          id: `DEC-${item.decision.id}`,
          applicationId: item.applicationReference,
          status: item.decision.decision,
          reason: item.decision.decisionReason,
          decidedAt: item.decision.decisionTimestamp,
          lenderId: `LND-${item.decision.lenderId}`,
          lenderName: item.decision.lenderName,
          lenderRole: 'LENDER',
          onChainTxPlaceholder: item.decision.blockchainTransactionHash ?? undefined,
        }
      : null,
    disbursement: item.disbursement
      ? {
          id: `DSB-${item.disbursement.id}`,
          applicationId: item.applicationReference,
          borrowerId: `BRW-${item.borrowerId}`,
          borrowerName: item.borrowerName,
          approvedAmount: Number(item.disbursement.approvedAmount),
          disbursedAmount:
            item.disbursement.disbursementStatus === 'DISBURSED'
              ? Number(item.disbursement.approvedAmount)
              : 0,
          status:
            item.disbursement.disbursementStatus === 'DISBURSED'
              ? 'DISBURSED'
              : item.disbursement.disbursementStatus === 'FAILED'
              ? 'FAILED'
              : 'NOT_DISBURSED',
          transactionHashPlaceholder: item.disbursement.transactionHash,
          timestamp: item.disbursement.createdAt,
          isDemoTransaction: item.disbursement.blockchainStatus !== 'CONFIRMED',
          networkLabel: item.disbursement.blockchainStatus,
        }
      : null,
  };
}

export const applicationService = {
  async getAllApplications(): Promise<LoanApplication[]> {
    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.get<
        ApiEnvelope<{ items: BackendLoanDto[] }>
      >(API_ENDPOINTS.applications.list, { params: { page: 0, size: 100 } });
      return data.data.items.map(mapBackendLoan);
    }
    await delay();
    return structuredClone(INITIAL_APPLICATIONS);
  },

  async getApplicationById(applicationId: string): Promise<LoanApplication | null> {
    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.get<ApiEnvelope<BackendLoanDto>>(
        API_ENDPOINTS.applications.detail(applicationId)
      );
      return mapBackendLoan(data.data);
    }
    await delay(80);
    const match = INITIAL_APPLICATIONS.find((app) => app.id === applicationId);
    return match ? structuredClone(match) : null;
  },
};
