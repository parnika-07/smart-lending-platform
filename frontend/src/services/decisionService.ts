import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  type ApiEnvelope,
} from '../config/apiConfig';
import { submitDecisionOnChain } from '../integrations/blockchain';
import type { LenderProfile, LoanDecision } from '../types';
import { generateDemoTxHash } from '../utils/formatters';

export interface SubmitDecisionPayload {
  applicationId: string;
  decision: 'APPROVED' | 'REJECTED';
  reason: string;
  lender: LenderProfile;
}

interface BackendDecisionDto {
  id: number;
  applicationReference: string;
  decision: 'APPROVED' | 'REJECTED';
  decisionReason: string;
  decisionTimestamp: string;
  lenderId: number;
  lenderName: string;
  blockchainTransactionHash: string | null;
}

export const decisionService = {
  async submitLoanDecision(payload: SubmitDecisionPayload): Promise<LoanDecision> {
    const trimmedReason = payload.reason.trim();
    if (!trimmedReason) {
      throw new Error('A decision reason is required before finalizing an application.');
    }

    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.post<ApiEnvelope<BackendDecisionDto>>(
        API_ENDPOINTS.decisions.submit(payload.applicationId),
        {
          decision: payload.decision,
          decisionReason: trimmedReason,
        }
      );
      const res = data.data;
      return {
        id: `DEC-${res.id}`,
        applicationId: res.applicationReference,
        status: res.decision,
        reason: res.decisionReason,
        decidedAt: res.decisionTimestamp,
        lenderId: `LND-${res.lenderId}`,
        lenderName: res.lenderName,
        lenderRole: 'LENDER',
        onChainTxPlaceholder: res.blockchainTransactionHash ?? undefined,
      };
    }

    const chainResult = await submitDecisionOnChain({
      applicationId: payload.applicationId,
      decision: payload.decision,
      reason: trimmedReason,
    });

    return {
      id: `DEC-${Date.now().toString().slice(-5)}`,
      applicationId: payload.applicationId,
      status: payload.decision,
      reason: trimmedReason,
      decidedAt: new Date().toISOString(),
      lenderId: payload.lender.id,
      lenderName: payload.lender.name,
      lenderRole: payload.lender.role,
      onChainTxPlaceholder: chainResult.txHash ?? generateDemoTxHash(),
    };
  },
};
