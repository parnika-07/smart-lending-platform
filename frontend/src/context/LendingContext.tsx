import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { API_CONFIG, tokenStorage } from '../config/apiConfig';
import {
  DEFAULT_LENDER_PROFILE,
  INITIAL_LENDER_ACTIVITIES,
  INITIAL_NOTIFICATIONS,
} from '../data/mockData';
import {
  applicationService,
  borrowerService,
  decisionService,
  disbursementService,
  repaymentService,
  riskService,
  transactionService,
} from '../services';
import type {
  AppNotification,
  Borrower,
  LenderActivity,
  LenderProfile,
  LoanAccount,
  LoanApplication,
  RepaymentScheduleItem,
  RiskAssessment,
  Transaction,
} from '../types';
import {
  LendingContext,
  type LendingContextValue,
  type PortfolioMetrics,
  type ToastMessage,
} from './lendingContextTypes';

function buildInitialSchedule(
  application: LoanApplication,
  disbursedDateIso: string
): RepaymentScheduleItem[] {
  const baseDate = new Date(disbursedDateIso);
  const installmentCount = Math.min(application.tenureMonths, 6);
  const installmentAmount =
    Math.round((application.requestedAmount / application.tenureMonths) * 100) / 100;

  return Array.from({ length: installmentCount }, (_, idx) => {
    const due = new Date(baseDate);
    due.setMonth(due.getMonth() + idx + 1);
    return {
      installmentNumber: idx + 1,
      dueDate: due.toISOString().slice(0, 10),
      scheduledAmount: installmentAmount,
      paidAmount: 0,
      status: idx === 0 ? 'DUE' : 'UPCOMING',
    };
  });
}

function applyRepaymentToSchedule(
  schedule: RepaymentScheduleItem[],
  totalRepaid: number
): RepaymentScheduleItem[] {
  let remaining = totalRepaid;
  return schedule.map((item, idx) => {
    if (remaining >= item.scheduledAmount - 0.01) {
      remaining = Math.max(0, Math.round((remaining - item.scheduledAmount) * 100) / 100);
      return {
        ...item,
        paidAmount: item.scheduledAmount,
        status: 'PAID',
      };
    }
    if (remaining > 0) {
      const paid = Math.round(remaining * 100) / 100;
      remaining = 0;
      return {
        ...item,
        paidAmount: paid,
        status: 'PARTIAL',
      };
    }
    const previousPaid = idx === 0 || schedule[idx - 1].paidAmount >= schedule[idx - 1].scheduledAmount;
    return {
      ...item,
      paidAmount: 0,
      status: previousPaid && item.status !== 'PAID' ? 'DUE' : 'UPCOMING',
    };
  });
}

export function LendingProvider({ children }: { children: ReactNode }) {
  const [applications, setApplications] = useState<LoanApplication[]>([]);
  const [borrowers, setBorrowers] = useState<Record<string, Borrower>>({});
  const [riskAssessments, setRiskAssessments] = useState<Record<string, RiskAssessment>>({});
  const [loanAccounts, setLoanAccounts] = useState<Record<string, LoanAccount>>({});
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activities, setActivities] = useState<LenderActivity[]>(INITIAL_LENDER_ACTIVITIES);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [lenderProfile, setLenderProfile] = useState<LenderProfile>(DEFAULT_LENDER_PROFILE);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4800);
    },
    [dismissToast]
  );

  const fetchSnapshot = useCallback(async () => {
    if (!API_CONFIG.useMockData && !tokenStorage.getAccessToken()) {
      setError('Authentication required in live API mode. Sign in as a LENDER below.');
      return;
    }
    setError(null);
    const [apps, brws, risks, loans, txs] = await Promise.all([
      applicationService.getAllApplications(),
      borrowerService.getAllBorrowers(),
      riskService.getAllRiskAssessments(),
      repaymentService.getAllLoanAccounts(),
      transactionService.getAllTransactions(),
    ]);
    setApplications(apps);
    setBorrowers(brws);
    setRiskAssessments(risks);
    setLoanAccounts(loans);
    setTransactions(
      [...txs].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    );
  }, []);

  const loadAllData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await fetchSnapshot();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to load lender dashboard data.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [fetchSnapshot]);

  useEffect(() => {
    let active = true;
    fetchSnapshot()
      .catch((err) => {
        if (!active) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load lender dashboard data.';
        setError(message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchSnapshot]);

  // Automatically sync when returning to the Lender tab in live API mode
  useEffect(() => {
    if (API_CONFIG.useMockData) return;
    const handleFocus = () => {
      if (tokenStorage.getAccessToken()) {
        void fetchSnapshot().catch(() => {});
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchSnapshot]);

  const metrics = useMemo<PortfolioMetrics>(() => {
    const totalApplications = applications.length;
    const pendingApplications = applications.filter((a) => a.status === 'PENDING').length;
    const approvedApplications = applications.filter((a) => a.status === 'APPROVED').length;
    const rejectedApplications = applications.filter((a) => a.status === 'REJECTED').length;
    const totalRequestedAmount = applications.reduce((sum, a) => sum + a.requestedAmount, 0);
    const totalDisbursedAmount = applications.reduce((sum, a) => {
      if (a.disbursement?.status === 'DISBURSED') {
        return sum + a.disbursement.disbursedAmount;
      }
      return sum;
    }, 0);
    const accountList = Object.values(loanAccounts);
    const totalRepaymentsReceived = accountList.reduce((sum, l) => sum + l.amountRepaid, 0);
    const totalOutstandingBalance = accountList.reduce(
      (sum, l) => sum + l.outstandingBalance,
      0
    );

    return {
      totalApplications,
      pendingApplications,
      approvedApplications,
      rejectedApplications,
      totalRequestedAmount,
      totalDisbursedAmount,
      totalRepaymentsReceived,
      totalOutstandingBalance,
    };
  }, [applications, loanAccounts]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const updateLenderProfile = useCallback(
    (updates: Partial<LenderProfile>) => {
      setLenderProfile((prev) => ({ ...prev, ...updates }));
      pushToast({
        title: 'Profile preferences saved',
        description: 'Lender workstation settings updated for this session.',
        variant: 'SUCCESS',
      });
    },
    [pushToast]
  );

  const submitDecision = useCallback(
    async (applicationId: string, decision: 'APPROVED' | 'REJECTED', reason: string) => {
      const target = applications.find((a) => a.id === applicationId);
      if (!target) {
        throw new Error(`Application ${applicationId} not found.`);
      }
      if (target.status !== 'PENDING') {
        throw new Error(
          `Application ${applicationId} is already finalized as ${target.status}.`
        );
      }

      const decisionRecord = await decisionService.submitLoanDecision({
        applicationId,
        decision,
        reason,
        lender: lenderProfile,
      });

      const nowIso = decisionRecord.decidedAt;
      const txHash = decisionRecord.onChainTxPlaceholder || `0xdemo_${Date.now()}`;

      setApplications((prev) =>
        prev.map((app) => {
          if (app.id !== applicationId) return app;
          return {
            ...app,
            status: decision,
            decision: decisionRecord,
            disbursement:
              decision === 'APPROVED'
                ? {
                    id: `DSB-${Date.now().toString().slice(-5)}`,
                    applicationId: app.id,
                    borrowerId: app.borrowerId,
                    borrowerName: app.borrowerName,
                    approvedAmount: app.requestedAmount,
                    disbursedAmount: 0,
                    status: 'NOT_DISBURSED',
                    transactionHashPlaceholder: null,
                    timestamp: null,
                    isDemoTransaction: true,
                    networkLabel: 'Sepolia Testnet (Placeholder)',
                    notes: 'Queued for lender disbursement initiation.',
                  }
                : null,
          };
        })
      );

      const newTx: Transaction = {
        id: `TX-${Date.now().toString().slice(-5)}`,
        applicationId,
        borrowerName: target.borrowerName,
        type: decision === 'APPROVED' ? 'LOAN_APPROVAL' : 'LOAN_REJECTION',
        amount: target.requestedAmount,
        transactionHash: txHash,
        timestamp: nowIso,
        status: 'SUCCESS',
        isDemoRecord: true,
        initiatedBy: `${lenderProfile.name} (${lenderProfile.role})`,
        notes: `${decision === 'APPROVED' ? 'Approved' : 'Rejected'}: ${decisionRecord.reason}`,
      };
      setTransactions((prev) => [newTx, ...prev]);

      setActivities((prev) => [
        {
          id: `ACT-${Date.now()}`,
          actionTitle:
            decision === 'APPROVED' ? 'Approved Application' : 'Rejected Application',
          description: `${
            decision === 'APPROVED' ? 'Approved' : 'Rejected'
          } ${target.borrowerName} (₹${target.requestedAmount.toLocaleString('en-IN')}).`,
          applicationId,
          timestamp: nowIso,
          category: decision === 'APPROVED' ? 'APPROVAL' : 'REJECTION',
        },
        ...prev,
      ]);

      setNotifications((prev) => [
        {
          id: `NTF-${Date.now()}`,
          title:
            decision === 'APPROVED' ? 'Loan Application Approved' : 'Loan Application Rejected',
          message: `${applicationId} (${target.borrowerName}) marked ${decision}.`,
          type: decision === 'APPROVED' ? 'SUCCESS' : 'INFO',
          timestamp: nowIso,
          read: false,
          linkTo: `/applications/${applicationId}`,
        },
        ...prev,
      ]);

      pushToast({
        title: `Application ${decision === 'APPROVED' ? 'Approved' : 'Rejected'}`,
        description: `${applicationId} (${target.borrowerName}) has been finalized.`,
        variant: decision === 'APPROVED' ? 'SUCCESS' : 'INFO',
      });
    },
    [applications, lenderProfile, pushToast]
  );

  const initiateDisbursement = useCallback(
    async (applicationId: string) => {
      const target = applications.find((a) => a.id === applicationId);
      if (!target) {
        throw new Error(`Application ${applicationId} not found.`);
      }

      const disbursementRecord = await disbursementService.initiateDisbursement(target);
      const txTimestamp = disbursementRecord.timestamp ?? new Date().toISOString();

      setApplications((prev) =>
        prev.map((app) =>
          app.id === applicationId ? { ...app, disbursement: disbursementRecord } : app
        )
      );

      setLoanAccounts((prev) => {
        if (prev[applicationId]) return prev;
        const schedule = buildInitialSchedule(target, txTimestamp);
        return {
          ...prev,
          [applicationId]: {
            applicationId: target.id,
            borrowerId: target.borrowerId,
            borrowerName: target.borrowerName,
            originalAmount: target.requestedAmount,
            interestRateAnnual: target.proposedInterestRate,
            tenureMonths: target.tenureMonths,
            amountRepaid: 0,
            outstandingBalance: target.requestedAmount,
            nextDueDate: schedule[0]?.dueDate ?? null,
            schedule,
            repayments: [],
          },
        };
      });

      const newTx: Transaction = {
        id: `TX-${Date.now().toString().slice(-5)}`,
        applicationId,
        borrowerName: target.borrowerName,
        type: 'DISBURSEMENT',
        amount: disbursementRecord.disbursedAmount,
        transactionHash: disbursementRecord.transactionHashPlaceholder ?? '0xdemo_pending',
        timestamp: txTimestamp,
        status: 'SUCCESS',
        isDemoRecord: disbursementRecord.isDemoTransaction,
        initiatedBy: `${lenderProfile.name} (${lenderProfile.role})`,
        notes: 'Simulated disbursement recorded; repayment schedule initialized.',
      };
      setTransactions((prev) => [newTx, ...prev]);

      setActivities((prev) => [
        {
          id: `ACT-${Date.now()}`,
          actionTitle: `Disbursed ₹${disbursementRecord.disbursedAmount.toLocaleString('en-IN')}`,
          description: `Simulated loan disbursement completed for ${target.borrowerName}.`,
          applicationId,
          timestamp: txTimestamp,
          category: 'DISBURSEMENT',
        },
        ...prev,
      ]);

      setNotifications((prev) => [
        {
          id: `NTF-${Date.now()}`,
          title: 'Loan Disbursed (Demo)',
          message: `₹${disbursementRecord.disbursedAmount.toLocaleString('en-IN')} disbursed for ${applicationId}.`,
          type: 'SUCCESS',
          timestamp: txTimestamp,
          read: false,
          linkTo: '/loans',
        },
        ...prev,
      ]);

      pushToast({
        title: 'Disbursement Executed (Simulated)',
        description: `₹${disbursementRecord.disbursedAmount.toLocaleString('en-IN')} disbursed to ${target.borrowerName}.`,
        variant: 'SUCCESS',
      });
    },
    [applications, lenderProfile, pushToast]
  );

  const recordRepayment = useCallback(
    async (applicationId: string, amount: number, referenceNote?: string) => {
      const account = loanAccounts[applicationId];
      if (!account) {
        throw new Error(`No active disbursed loan account found for ${applicationId}.`);
      }

      const repaymentRecord = await repaymentService.recordRepayment({
        loanAccount: account,
        amount,
        referenceNote,
      });

      const nextAmountRepaid =
        Math.round((account.amountRepaid + repaymentRecord.amount) * 100) / 100;
      const nextOutstanding = Math.max(
        0,
        Math.round((account.originalAmount - nextAmountRepaid) * 100) / 100
      );
      const updatedSchedule = applyRepaymentToSchedule(account.schedule, nextAmountRepaid);
      const nextDueItem = updatedSchedule.find((item) => item.status !== 'PAID');

      setLoanAccounts((prev) => ({
        ...prev,
        [applicationId]: {
          ...account,
          amountRepaid: nextAmountRepaid,
          outstandingBalance: nextOutstanding,
          nextDueDate: nextOutstanding === 0 ? null : nextDueItem?.dueDate ?? account.nextDueDate,
          schedule: updatedSchedule,
          repayments: [repaymentRecord, ...account.repayments],
        },
      }));

      const newTx: Transaction = {
        id: `TX-${Date.now().toString().slice(-5)}`,
        applicationId,
        borrowerName: account.borrowerName,
        type: 'REPAYMENT',
        amount: repaymentRecord.amount,
        transactionHash: repaymentRecord.transactionHashPlaceholder,
        timestamp: repaymentRecord.timestamp,
        status: 'SUCCESS',
        isDemoRecord: repaymentRecord.isDemoTransaction,
        initiatedBy: `${lenderProfile.name} (${lenderProfile.role})`,
        notes: repaymentRecord.referenceNote ?? 'Repayment recorded.',
      };
      setTransactions((prev) => [newTx, ...prev]);

      setActivities((prev) => [
        {
          id: `ACT-${Date.now()}`,
          actionTitle: `Recorded Repayment (₹${repaymentRecord.amount.toLocaleString('en-IN')})`,
          description: `Updated balance for ${account.borrowerName} (₹${nextOutstanding.toLocaleString('en-IN')} remaining).`,
          applicationId,
          timestamp: repaymentRecord.timestamp,
          category: 'REPAYMENT',
        },
        ...prev,
      ]);

      setNotifications((prev) => [
        {
          id: `NTF-${Date.now()}`,
          title: 'Repayment Recorded',
          message: `₹${repaymentRecord.amount.toLocaleString('en-IN')} applied to ${applicationId}.`,
          type: 'SUCCESS',
          timestamp: repaymentRecord.timestamp,
          read: false,
          linkTo: '/loans',
        },
        ...prev,
      ]);

      pushToast({
        title: 'Repayment Recorded',
        description: `₹${repaymentRecord.amount.toLocaleString('en-IN')} applied. Remaining balance: ₹${nextOutstanding.toLocaleString('en-IN')}.`,
        variant: 'SUCCESS',
      });
    },
    [lenderProfile, loanAccounts, pushToast]
  );

  const runRiskAssessment = useCallback(
    async (applicationId: string) => {
      const assessment = await riskService.triggerRiskAssessment(applicationId);
      setRiskAssessments((prev) => ({
        ...prev,
        [applicationId]: assessment,
      }));
      setApplications((prev) =>
        prev.map((app) =>
          app.id === applicationId
            ? {
                ...app,
                aiRiskCategory: assessment.riskCategory,
                aiRiskScore: assessment.creditRiskScore,
              }
            : app
        )
      );
      pushToast({
        title: 'AI Risk Assessment Complete',
        description: `${applicationId} scored ${assessment.creditRiskScore}/1000 (${assessment.riskCategory} RISK).`,
        variant: 'SUCCESS',
      });
    },
    [pushToast]
  );

  const resetDemoSession = useCallback(async () => {
    setActivities(INITIAL_LENDER_ACTIVITIES);
    setNotifications(INITIAL_NOTIFICATIONS);
    setLenderProfile(DEFAULT_LENDER_PROFILE);
    await loadAllData();
    pushToast({
      title: 'Demo Session Reset',
      description: 'All mock applications, loans, and transactions restored to initial state.',
      variant: 'INFO',
    });
  }, [loadAllData, pushToast]);

  const value: LendingContextValue = {
    applications,
    borrowers,
    riskAssessments,
    loanAccounts,
    transactions,
    activities,
    notifications,
    lenderProfile,
    metrics,
    isLoading,
    error,
    toasts,
    dismissToast,
    pushToast,
    markNotificationRead,
    markAllNotificationsRead,
    updateLenderProfile,
    submitDecision,
    initiateDisbursement,
    recordRepayment,
    runRiskAssessment,
    resetDemoSession,
    reloadData: loadAllData,
  };

  return <LendingContext.Provider value={value}>{children}</LendingContext.Provider>;
}
