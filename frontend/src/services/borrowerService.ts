import {
  API_CONFIG,
  API_ENDPOINTS,
  apiClient,
  type ApiEnvelope,
} from '../config/apiConfig';
import { INITIAL_BORROWERS } from '../data/mockData';
import type { Borrower } from '../types';

const delay = (ms = 100) => new Promise((resolve) => setTimeout(resolve, ms));

interface BackendBorrowerDto {
  borrowerProfileId: number;
  fullName: string;
  syntheticEmail: string;
  syntheticPhone: string;
  location: string;
  employmentType: Borrower['employmentType'];
  employerName: string;
  jobTitle: string;
  employmentLengthMonths: number;
  monthlyIncome: number;
  existingDebt: number;
  creditHistoryMonths: number;
  pastLoansCompleted: number;
  identityVerificationStatus: string;
  documents: Array<{
    id: number;
    documentType: string;
    ipfsCid: string;
    originalFilename: string;
    verificationStatus: string;
    uploadedAt: string;
  }>;
}

function mapBorrower(dto: BackendBorrowerDto): Borrower {
  return {
    id: `BRW-${dto.borrowerProfileId}`,
    fullName: dto.fullName,
    identityVerificationStatus:
      dto.identityVerificationStatus === 'DEMO_VERIFIED'
        ? 'VERIFIED'
        : dto.identityVerificationStatus === 'FLAGGED'
        ? 'FLAGGED'
        : 'PENDING_REVIEW',
    syntheticEmail: dto.syntheticEmail,
    syntheticPhone: dto.syntheticPhone || '+1 (555) 010-0000',
    location: dto.location || 'Remote',
    employmentType: dto.employmentType,
    employerName: dto.employerName,
    jobTitle: dto.jobTitle,
    employmentTenureMonths: dto.employmentLengthMonths,
    monthlyIncome: Number(dto.monthlyIncome),
    existingMonthlyObligations: Number(dto.existingDebt),
    creditHistoryMonths: dto.creditHistoryMonths,
    pastLoansCompleted: dto.pastLoansCompleted,
    documents: dto.documents.map((doc) => ({
      id: `DOC-${doc.id}`,
      title: doc.originalFilename,
      documentType: doc.documentType,
      storageId: `ipfs://${doc.ipfsCid}`,
      uploadedAt: doc.uploadedAt,
      verificationStatus:
        doc.verificationStatus === 'IPFS_PINNED' ? 'VERIFIED' : 'PENDING',
    })),
    historicalRepayments: [],
  };
}

export const borrowerService = {
  async getBorrowerByApplicationId(applicationId: string): Promise<Borrower | null> {
    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.get<ApiEnvelope<BackendBorrowerDto>>(
        API_ENDPOINTS.applications.borrower(applicationId)
      );
      return mapBorrower(data.data);
    }
    return null;
  },

  async getBorrowerById(borrowerId: string): Promise<Borrower | null> {
    if (!API_CONFIG.useMockData) {
      return null;
    }
    await delay();
    const borrower = INITIAL_BORROWERS[borrowerId];
    return borrower ? structuredClone(borrower) : null;
  },

  async getAllBorrowers(): Promise<Record<string, Borrower>> {
    if (!API_CONFIG.useMockData) {
      const { data } = await apiClient.get<
        ApiEnvelope<{ items: Array<{ applicationReference: string }> }>
      >(API_ENDPOINTS.applications.list, { params: { page: 0, size: 100 } });

      const entries = await Promise.all(
        data.data.items.map(async (loan) => {
          const b = await this.getBorrowerByApplicationId(loan.applicationReference);
          return b ? ([b.id, b] as const) : null;
        })
      );
      return Object.fromEntries(entries.filter((e): e is readonly [string, Borrower] => e !== null));
    }
    await delay(60);
    return structuredClone(INITIAL_BORROWERS);
  },
};
