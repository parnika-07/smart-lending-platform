import { IndianRupee, Send } from 'lucide-react';
import { useState } from 'react';
import { ErrorState, LoadingState } from '../components/common';
import { DisbursementSection, RepaymentSection } from '../components/loans';
import { useLending } from '../hooks';
import { formatCurrency } from '../utils/formatters';

type LoanTab = 'disbursement' | 'repayment';

export function LoanManagementPage() {
  const { applications, metrics, isLoading, error, reloadData } = useLending();
  const [activeTab, setActiveTab] = useState<LoanTab>('disbursement');

  if (isLoading) return <LoadingState label="Loading loan disbursement & repayment desk..." />;
  if (error) return <ErrorState message={error} onRetry={reloadData} />;

  const awaitingDisbursementCount = applications.filter(
    (a) => a.status === 'APPROVED' && a.disbursement?.status !== 'DISBURSED'
  ).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Loan Disbursement &amp; Repayment Management
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Disburse approved loans and record repayments
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('disbursement')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'disbursement'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            Disbursements
            {awaitingDisbursementCount > 0 && (
              <span className="rounded bg-amber-400/20 px-1.5 py-0.2 text-[10px] font-bold">
                {awaitingDisbursementCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('repayment')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'repayment'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <IndianRupee className="h-3.5 w-3.5" />
            Repayments
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Awaiting Disbursement
          </p>
          <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
            {awaitingDisbursementCount} approved loans
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Principal Disbursed
          </p>
          <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
            {formatCurrency(metrics.totalDisbursedAmount)}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Active Outstanding Balance
          </p>
          <p className="mt-1 text-lg font-bold text-blue-800 tabular-nums">
            {formatCurrency(metrics.totalOutstandingBalance)}
          </p>
        </div>
      </div>

      {activeTab === 'disbursement' ? <DisbursementSection /> : <RepaymentSection />}
    </div>
  );
}
