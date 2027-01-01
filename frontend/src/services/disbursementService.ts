import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  type ApiEnvelope,
} from '../config/apiConfig';
import { BLOCKCHAIN_NETWORK_CONFIG, disburseLoanOnChain } from '../integrations/blockchain';
import type { Disbursement, LoanApplication } from '../types';
import { generateDemoTxHash } from '../utils/formatters';

interface BackendDisbursementDto {
  id: number;
  applicationReference: string;
  approvedAmount: number;
  disbursementStatus: 'DISBURSED' | 'FAILED' | 'NOT_DISBURSED';
  transactionHash: string | null;
  blockchainStatus: string;
  createdAt: string;
}

export const disbursementService = {
  async initiateDisbursement(application: LoanApplication): Promise<Disbursement> {
    if (application.status !== 'APPROVED') {
      throw new Error(
        `Cannot disburse application ${application.id} because its status is ${application.status}. Only APPROVED applications can be disbursed.`
      );
    }

    if (application.disbursement?.status === 'DISBURSED') {
      throw new Error(`Application ${application.id} has already been disbursed.`);
    }

    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.post<ApiEnvelope<BackendDisbursementDto>>(
        API_ENDPOINTS.disbursements.initiate(application.id)
      );
      const res = data.data;
      return {
        id: `DSB-${res.id}`,
        applicationId: res.applicationReference,
        borrowerId: application.borrowerId,
        borrowerName: application.borrowerName,
        approvedAmount: Number(res.approvedAmount),
        disbursedAmount: res.disbursementStatus === 'DISBURSED' ? Number(res.approvedAmount) : 0,
        status: res.disbursementStatus,
        transactionHashPlaceholder: res.transactionHash,
        timestamp: res.createdAt,
        isDemoTransaction: res.blockchainStatus !== 'CONFIRMED',
        networkLabel: res.blockchainStatus,
      };
    }

    const chainResult = await disburseLoanOnChain({
      applicationId: application.id,
      amount: application.requestedAmount,
    });

    return {
      id: `DSB-${Date.now().toString().slice(-5)}`,
      applicationId: application.id,
      borrowerId: application.borrowerId,
      borrowerName: application.borrowerName,
      approvedAmount: application.requestedAmount,
      disbursedAmount: application.requestedAmount,
      status: 'DISBURSED',
      transactionHashPlaceholder: chainResult.txHash ?? generateDemoTxHash(),
      timestamp: new Date().toISOString(),
      isDemoTransaction: !chainResult.contractConfigured,
      networkLabel: `${BLOCKCHAIN_NETWORK_CONFIG.chainName} (Placeholder)`,
      notes: chainResult.message,
    };
  },
};
