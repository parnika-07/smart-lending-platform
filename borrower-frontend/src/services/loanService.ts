import { ApiRequestError, apiClient, type ApiEnvelope } from './apiClient';
import type {
  DocumentDto,
  LoanAgreementDto,
  LoanApplicationDto,
  LoanDecisionDto,
  PagedResponse,
  RepaymentDto,
  RepaymentSummaryDto,
  RiskAssessmentDto,
} from '../types/borrower';

export interface ApplyLoanPayload {
  requestedAmount: number;
  tenureMonths: number;
  proposedInterestRate?: number;
  loanPurpose: string;
  monthlyIncome?: number;
  pastLoansCompleted?: number;
}

export interface RiskAssessmentLookupResult {
  status: 'AVAILABLE' | 'PENDING_ML' | 'ML_UNAVAILABLE';
  assessment: RiskAssessmentDto | null;
  message?: string;
}

export const loanService = {
  async applyForLoan(payload: ApplyLoanPayload): Promise<LoanApplicationDto> {
    const { data } = await apiClient.post<ApiEnvelope<LoanApplicationDto>>('/loans', payload);
    return data.data;
  },

  async getMyApplications(): Promise<LoanApplicationDto[]> {
    const { data } = await apiClient.get<ApiEnvelope<PagedResponse<LoanApplicationDto>>>(
      '/loans/my-applications',
      { params: { page: 0, size: 100 } }
    );
    return data.data.items;
  },

  async getLoanById(idOrRef: string): Promise<LoanApplicationDto> {
    const { data } = await apiClient.get<ApiEnvelope<LoanApplicationDto>>(`/loans/${idOrRef}`);
    return data.data;
  },

  async getLoanDecision(idOrRef: string): Promise<LoanDecisionDto | null> {
    try {
      const { data } = await apiClient.get<ApiEnvelope<LoanDecisionDto>>(
        `/loans/${idOrRef}/decision`
      );
      return data.data;
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  /**
   * Fetches AI risk assessment & SHAP explanations from Spring Boot without crashing
   * when the Python ML service has not yet been integrated or triggered.
   */
  async getRiskAssessmentSafe(idOrRef: string): Promise<RiskAssessmentLookupResult> {
    try {
      const { data } = await apiClient.get<ApiEnvelope<RiskAssessmentDto>>(
        `/loans/${idOrRef}/risk-assessment`
      );
      return { status: 'AVAILABLE', assessment: data.data };
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (err.status === 404) {
          return {
            status: 'PENDING_ML',
            assessment: null,
            message:
              'AI risk assessment has not been generated for this loan yet. Once the Python ML service is connected and evaluated by the lender, your score and SHAP breakdown will appear here.',
          };
        }
        if (err.status === 503) {
          return {
            status: 'ML_UNAVAILABLE',
            assessment: null,
            message: err.message,
          };
        }
      }
      throw err;
    }
  },

  async getRepaymentSummary(idOrRef: string): Promise<RepaymentSummaryDto> {
    const { data } = await apiClient.get<ApiEnvelope<RepaymentSummaryDto>>(
      `/loans/${idOrRef}/repayment-summary`
    );
    return data.data;
  },

  async getRepayments(idOrRef: string): Promise<RepaymentDto[]> {
    const { data } = await apiClient.get<ApiEnvelope<RepaymentDto[]>>(
      `/loans/${idOrRef}/repayments`
    );
    return data.data;
  },

  async getLoanAgreement(idOrRef: string): Promise<LoanAgreementDto> {
    const { data } = await apiClient.get<ApiEnvelope<LoanAgreementDto>>(
      `/loans/${idOrRef}/agreement`
    );
    return data.data;
  },

  async uploadDocument(
    applicationId: string,
    documentType: string,
    file: File
  ): Promise<DocumentDto> {
    const formData = new FormData();
    formData.append('applicationId', applicationId);
    formData.append('documentType', documentType);
    formData.append('file', file);

    const { data } = await apiClient.post<ApiEnvelope<DocumentDto>>(
      '/documents/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return data.data;
  },

  async downloadDocumentBlob(docId: number): Promise<Blob> {
    const response = await apiClient.get(`/documents/${docId}`, {
      responseType: 'blob',
    });
    return response.data as Blob;
  },
};
