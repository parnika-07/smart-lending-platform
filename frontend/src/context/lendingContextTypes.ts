import { createContext } from 'react';
import type {
  AppNotification,
  Borrower,
  LenderActivity,
  LenderProfile,
  LoanAccount,
  LoanApplication,
  RiskAssessment,
  Transaction,
} from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'SUCCESS' | 'ERROR' | 'INFO' | 'WARNING';
}

export interface PortfolioMetrics {
  totalApplications: number;
  pendingApplications: number;
  approvedApplications: number;
  rejectedApplications: number;
  totalRequestedAmount: number;
  totalDisbursedAmount: number;
  totalRepaymentsReceived: number;
  totalOutstandingBalance: number;
}

export interface LendingContextValue {
  applications: LoanApplication[];
  borrowers: Record<string, Borrower>;
  riskAssessments: Record<string, RiskAssessment>;
  loanAccounts: Record<string, LoanAccount>;
  transactions: Transaction[];
  activities: LenderActivity[];
  notifications: AppNotification[];
  lenderProfile: LenderProfile;
  metrics: PortfolioMetrics;
  isLoading: boolean;
  error: string | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateLenderProfile: (updates: Partial<LenderProfile>) => void;
  submitDecision: (
    applicationId: string,
    decision: 'APPROVED' | 'REJECTED',
    reason: string
  ) => Promise<void>;
  initiateDisbursement: (applicationId: string) => Promise<void>;
  recordRepayment: (
    applicationId: string,
    amount: number,
    referenceNote?: string
  ) => Promise<void>;
  runRiskAssessment: (applicationId: string) => Promise<void>;
  resetDemoSession: () => Promise<void>;
  reloadData: () => Promise<void>;
}

export const LendingContext = createContext<LendingContextValue | null>(null);
