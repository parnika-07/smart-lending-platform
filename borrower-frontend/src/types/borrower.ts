export type UserRole = 'BORROWER' | 'LENDER' | 'ADMIN' | 'AUDITOR';

export type IdentityVerificationStatus =
  | 'UNVERIFIED'
  | 'PENDING_REVIEW'
  | 'DEMO_VERIFIED'
  | 'FLAGGED';

export type ApplicationStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'DISBURSEMENT_PENDING'
  | 'DISBURSED'
  | 'ACTIVE'
  | 'REPAID'
  | 'DEFAULTED';

export type RiskCategory = 'LOW' | 'MEDIUM' | 'HIGH';

export type EmploymentType =
  | 'FULL_TIME'
  | 'SELF_EMPLOYED'
  | 'CONTRACT'
  | 'BUSINESS_OWNER';

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  accountStatus: string;
  identityVerificationStatus: IdentityVerificationStatus | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: UserProfile;
}

export interface IdentityVerificationDto {
  id: number;
  userId: number;
  verificationStatus: IdentityVerificationStatus;
  verificationMethod: string;
  credentialReference: string;
  demoVerification: boolean;
  disclaimer: string;
  verifiedAt: string;
}

export interface LoanDecisionDto {
  id: number;
  applicationReference: string;
  decision: 'APPROVED' | 'REJECTED';
  decisionReason: string;
  decisionTimestamp: string;
  lenderId: number;
  lenderName: string;
  blockchainTransactionHash: string | null;
  blockchainStatus: string;
}

export interface DisbursementDto {
  id: number;
  applicationReference: string;
  approvedAmount: number;
  disbursementStatus: 'NOT_DISBURSED' | 'PENDING' | 'DISBURSED' | 'FAILED';
  transactionHash: string | null;
  blockchainStatus: string;
  createdAt: string;
}

export interface LoanApplicationDto {
  id: number;
  applicationReference: string;
  borrowerId: number;
  borrowerName: string;
  requestedAmount: number;
  tenureMonths: number;
  proposedInterestRate: number;
  loanPurpose: string;
  applicationStatus: ApplicationStatus;
  aiRiskCategory: RiskCategory | null;
  aiRiskScore: number | null;
  decision: LoanDecisionDto | null;
  disbursement: DisbursementDto | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShapFeatureDto {
  feature_name: string;
  feature_value: unknown;
  shap_value: number;
  impact: string;
}

export interface RiskAssessmentDto {
  id: number;
  applicationReference: string;
  modelVersion: string;
  riskScore: number;
  riskCategory: RiskCategory;
  predictionSummary: string;
  shapExplanation: ShapFeatureDto[];
  createdAt: string;
}

export interface DocumentDto {
  id: number;
  applicationId: number;
  applicationReference: string;
  documentType: string;
  ipfsCid: string;
  originalFilename: string;
  contentType: string;
  fileSizeBytes: number;
  placeholderCid: boolean;
  verificationStatus: string;
  uploadedAt: string;
}

export interface RepaymentDto {
  id: number;
  applicationReference: string;
  amount: number;
  repaymentStatus: 'PENDING' | 'CONFIRMED' | 'FAILED';
  transactionHash: string | null;
  blockchainStatus: string;
  referenceNote: string | null;
  repaymentDate: string;
}

export interface RepaymentSummaryDto {
  applicationReference: string;
  borrowerName: string;
  originalLoanAmount: number;
  totalRepaid: number;
  outstandingBalance: number;
  applicationStatus: ApplicationStatus;
  repayments: RepaymentDto[];
}

export interface LoanAgreementDto {
  applicationReference: string;
  borrowerName: string;
  borrowerEmail: string;
  principalAmount: number;
  tenureMonths: number;
  proposedInterestRate: number;
  loanPurpose: string;
  applicationStatus: ApplicationStatus;
  decision: string;
  decisionReason: string;
  agreementGeneratedAt: string;
  documents: DocumentDto[];
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
