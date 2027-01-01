export type RiskCategory = 'LOW' | 'MEDIUM' | 'HIGH';

export type ApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type IdentityVerificationStatus = 'VERIFIED' | 'PENDING_REVIEW' | 'FLAGGED';

export type DisbursementStatus = 'NOT_DISBURSED' | 'DISBURSED' | 'FAILED';

export type TransactionType =
  | 'LOAN_APPROVAL'
  | 'LOAN_REJECTION'
  | 'DISBURSEMENT'
  | 'REPAYMENT';

export type TransactionStatus = 'SUCCESS' | 'FAILED' | 'PENDING';

export interface BorrowerDocument {
  id: string;
  title: string;
  documentType: string;
  storageId: string;
  uploadedAt: string;
  verificationStatus: 'VERIFIED' | 'PENDING' | 'FLAGGED';
}

export interface BorrowerHistoricalRepayment {
  id: string;
  referenceLoanId: string;
  dueDate: string;
  paidDate: string | null;
  amount: number;
  status: 'ON_TIME' | 'LATE' | 'MISSED';
}

export interface Borrower {
  id: string;
  fullName: string;
  identityVerificationStatus: IdentityVerificationStatus;
  syntheticEmail: string;
  syntheticPhone: string;
  location: string;
  employmentType: 'FULL_TIME' | 'SELF_EMPLOYED' | 'CONTRACT' | 'BUSINESS_OWNER';
  employerName: string;
  jobTitle: string;
  employmentTenureMonths: number;
  monthlyIncome: number;
  existingMonthlyObligations: number;
  creditHistoryMonths: number;
  pastLoansCompleted: number;
  documents: BorrowerDocument[];
  historicalRepayments: BorrowerHistoricalRepayment[];
}

export interface SHAPFeatureContribution {
  featureName: string;
  featureLabel: string;
  featureValue: string;
  shapValue: number; // Positive increases default risk, negative reduces default risk
  impactDirection: 'INCREASES_RISK' | 'DECREASES_RISK';
}

export interface SHAPExplanation {
  applicationId: string;
  baseValue: number;
  outputValue: number;
  modelVersion: string;
  isIllustrativeDemoData: boolean;
  dataSourceLabel: string;
  explanationSummary: string;
  features: SHAPFeatureContribution[];
}

export interface RiskAssessment {
  applicationId: string;
  riskCategory: RiskCategory;
  creditRiskScore: number; // 0 to 1000 scale (higher = lower risk)
  probabilityOfDefault: number; // 0.0 to 1.0
  modelVersion: string;
  evaluatedAt: string;
  isIllustrativeDemoData: boolean;
  dataSourceLabel: string;
  predictionSummary: string;
  keyInfluencingFactors: string[];
  shapExplanation: SHAPExplanation;
}

export interface LoanDecision {
  id: string;
  applicationId: string;
  status: 'APPROVED' | 'REJECTED';
  reason: string;
  decidedAt: string;
  lenderId: string;
  lenderName: string;
  lenderRole: 'LENDER';
  onChainTxPlaceholder?: string;
}

export interface Disbursement {
  id: string;
  applicationId: string;
  borrowerId: string;
  borrowerName: string;
  approvedAmount: number;
  disbursedAmount: number;
  status: DisbursementStatus;
  transactionHashPlaceholder: string | null;
  timestamp: string | null;
  isDemoTransaction: boolean;
  networkLabel: string;
  notes?: string;
}

export interface RepaymentScheduleItem {
  installmentNumber: number;
  dueDate: string;
  scheduledAmount: number;
  paidAmount: number;
  status: 'PAID' | 'PARTIAL' | 'DUE' | 'UPCOMING';
}

export interface Repayment {
  id: string;
  applicationId: string;
  borrowerId: string;
  borrowerName: string;
  amount: number;
  timestamp: string;
  transactionHashPlaceholder: string;
  status: TransactionStatus;
  isDemoTransaction: boolean;
  referenceNote?: string;
}

export interface LoanAccount {
  applicationId: string;
  borrowerId: string;
  borrowerName: string;
  originalAmount: number;
  interestRateAnnual: number;
  tenureMonths: number;
  amountRepaid: number;
  outstandingBalance: number;
  nextDueDate: string | null;
  schedule: RepaymentScheduleItem[];
  repayments: Repayment[];
}

export interface Transaction {
  id: string;
  applicationId: string;
  borrowerName: string;
  type: TransactionType;
  amount: number | null;
  transactionHash: string;
  timestamp: string;
  status: TransactionStatus;
  isDemoRecord: boolean;
  initiatedBy: string;
  notes: string;
  failureReason?: string;
}

export interface LoanApplication {
  id: string;
  borrowerId: string;
  borrowerName: string;
  requestedAmount: number;
  tenureMonths: number;
  proposedInterestRate: number;
  purpose: string;
  applicationDate: string;
  aiRiskCategory: RiskCategory | null;
  aiRiskScore: number | null;
  status: ApplicationStatus;
  decision: LoanDecision | null;
  disbursement: Disbursement | null;
}

export interface LenderProfile {
  id: string;
  name: string;
  role: 'LENDER';
  title: string;
  institutionName: string;
  email: string;
  walletAddressPlaceholder: string;
}

export interface LenderActivity {
  id: string;
  actionTitle: string;
  description: string;
  applicationId: string;
  timestamp: string;
  category: 'APPROVAL' | 'REJECTION' | 'DISBURSEMENT' | 'REPAYMENT' | 'RISK_REVIEW';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'SUCCESS' | 'ERROR' | 'INFO' | 'WARNING';
  timestamp: string;
  read: boolean;
  linkTo?: string;
}
