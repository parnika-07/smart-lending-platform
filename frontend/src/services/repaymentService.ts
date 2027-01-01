import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  type ApiEnvelope,
} from '../config/apiConfig';
import { INITIAL_LOAN_ACCOUNTS } from '../data/mockData';
import { recordRepaymentOnChain } from '../integrations/blockchain';
import type { LoanAccount, Repayment } from '../types';
import { generateDemoTxHash } from '../utils/formatters';

export interface RecordRepaymentPayload {
  loanAccount: LoanAccount;
  amount: number;
  referenceNote?: string;
}

interface BackendRepaymentDto {
  id: number;
  applicationReference: string;
  amount: number;
  repaymentStatus: 'PENDING' | 'CONFIRMED' | 'FAILED';
  transactionHash: string | null;
  blockchainStatus: string;
  referenceNote: string | null;
  repaymentDate: string;
}

interface BackendRepaymentSummaryDto {
  applicationReference: string;
  borrowerName: string;
  originalLoanAmount: number;
  totalRepaid: number;
  outstandingBalance: number;
  repayments: BackendRepaymentDto[];
}

export const repaymentService = {
  async getAllLoanAccounts(): Promise<Record<string, LoanAccount>> {
    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.get<
        ApiEnvelope<{
          items: Array<{
            applicationReference: string;
            borrowerId: number;
            borrowerName: string;
            proposedInterestRate: number;
            tenureMonths: number;
            applicationStatus: string;
          }>;
        }>
      >(API_ENDPOINTS.applications.list, { params: { page: 0, size: 100 } });

      const disbursedLoans = data.data.items.filter((l) =>
        ['DISBURSED', 'ACTIVE', 'REPAID'].includes(l.applicationStatus)
      );

      const entries = await Promise.all(
        disbursedLoans.map(async (loan) => {
          const summaryRes = await apiClient.get<ApiEnvelope<BackendRepaymentSummaryDto>>(
            API_ENDPOINTS.repayments.summary(loan.applicationReference)
          );
          const s = summaryRes.data.data;
          const account: LoanAccount = {
            applicationId: s.applicationReference,
            borrowerId: `BRW-${loan.borrowerId}`,
            borrowerName: s.borrowerName,
            originalAmount: Number(s.originalLoanAmount),
            interestRateAnnual: Number(loan.proposedInterestRate),
            tenureMonths: loan.tenureMonths,
            amountRepaid: Number(s.totalRepaid),
            outstandingBalance: Number(s.outstandingBalance),
            nextDueDate: null,
            schedule: [],
            repayments: s.repayments.map((r) => ({
              id: `REP-${r.id}`,
              applicationId: r.applicationReference,
              borrowerId: `BRW-${loan.borrowerId}`,
              borrowerName: s.borrowerName,
              amount: Number(r.amount),
              timestamp: r.repaymentDate,
              transactionHashPlaceholder: r.transactionHash ?? 'NOT_CONFIGURED',
              status: r.repaymentStatus === 'CONFIRMED' ? 'SUCCESS' : 'FAILED',
              isDemoTransaction: r.blockchainStatus !== 'CONFIRMED',
              referenceNote: r.referenceNote ?? undefined,
            })),
          };
          return [s.applicationReference, account] as const;
        })
      );

      return Object.fromEntries(entries);
    }
    return structuredClone(INITIAL_LOAN_ACCOUNTS);
  },

  validateRepaymentAmount(amount: number, outstandingBalance: number): string | null {
    if (!Number.isFinite(amount) || Number.isNaN(amount)) {
      return 'Please enter a valid numeric repayment amount.';
    }
    if (amount <= 0) {
      return 'Repayment amount must be greater than ₹0.';
    }
    if (outstandingBalance <= 0) {
      return 'This loan is already fully repaid.';
    }
    if (amount > outstandingBalance) {
      return `Repayment cannot exceed the outstanding balance of ₹${outstandingBalance.toLocaleString('en-IN')}.`;
    }
    return null;
  },

  async recordRepayment(payload: RecordRepaymentPayload): Promise<Repayment> {
    const validationError = this.validateRepaymentAmount(
      payload.amount,
      payload.loanAccount.outstandingBalance
    );
    if (validationError) {
      throw new Error(validationError);
    }

    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.post<ApiEnvelope<BackendRepaymentDto>>(
        API_ENDPOINTS.repayments.record(payload.loanAccount.applicationId),
        {
          amount: payload.amount,
          referenceNote: payload.referenceNote,
        }
      );
      const r = data.data;
      return {
        id: `REP-${r.id}`,
        applicationId: r.applicationReference,
        borrowerId: payload.loanAccount.borrowerId,
        borrowerName: payload.loanAccount.borrowerName,
        amount: Number(r.amount),
        timestamp: r.repaymentDate,
        transactionHashPlaceholder: r.transactionHash ?? 'NOT_CONFIGURED',
        status: r.repaymentStatus === 'CONFIRMED' ? 'SUCCESS' : 'FAILED',
        isDemoTransaction: r.blockchainStatus !== 'CONFIRMED',
        referenceNote: r.referenceNote ?? undefined,
      };
    }

    const chainResult = await recordRepaymentOnChain({
      applicationId: payload.loanAccount.applicationId,
      amount: payload.amount,
    });

    return {
      id: `REP-${Date.now().toString().slice(-5)}`,
      applicationId: payload.loanAccount.applicationId,
      borrowerId: payload.loanAccount.borrowerId,
      borrowerName: payload.loanAccount.borrowerName,
      amount: Math.round(payload.amount * 100) / 100,
      timestamp: new Date().toISOString(),
      transactionHashPlaceholder: chainResult.txHash ?? generateDemoTxHash(),
      status: 'SUCCESS',
      isDemoTransaction: !chainResult.contractConfigured,
      referenceNote: payload.referenceNote?.trim() || 'Lender-recorded manual repayment',
    };
  },
};
