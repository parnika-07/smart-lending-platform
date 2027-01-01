import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApplicationStatusBadge, RiskCategoryBadge } from '../components/StatusBadges';
import { loanService } from '../services/loanService';
import type { LoanApplicationDto } from '../types/borrower';
import { formatCurrency, formatDateTime, truncateCidOrHash } from '../utils/formatters';

export function LoanStatusPage() {
  const { id } = useParams<{ id?: string }>();
  const [loans, setLoans] = useState<LoanApplicationDto[]>([]);
  const [selectedRef, setSelectedRef] = useState(id || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loanService
      .getMyApplications()
      .then((items) => {
        if (!active) return;
        setLoans(items);
        if (!id && items.length > 0) {
          setSelectedRef(items[0].applicationReference);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load loan details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const activeLoan =
    loans.find((l) => l.applicationReference === (id || selectedRef)) ?? loans[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Loan Status &amp; Underwriting Decision
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Application ID, decision, and settlement status
          </p>
        </div>

        {loans.length > 1 && (
          <select
            value={activeLoan?.applicationReference ?? ''}
            onChange={(e) => setSelectedRef(e.target.value)}
            aria-label="Select loan application"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            {loans.map((l) => (
              <option key={l.applicationReference} value={l.applicationReference}>
                {l.applicationReference} — {formatCurrency(l.requestedAmount)}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white py-14 text-center text-xs text-slate-500">
          Loading loan details...
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      ) : !activeLoan ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No loan applications found.{' '}
          <Link to="/apply" className="font-semibold text-blue-700 hover:underline">
            Submit your first loan application
          </Link>
          .
        </div>
      ) : (
        <div className="space-y-5">
          {/* Core Loan Metadata */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs text-slate-500">Application ID</p>
                <h2 className="font-mono text-lg font-bold text-slate-900">
                  {activeLoan.applicationReference}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <RiskCategoryBadge category={activeLoan.aiRiskCategory} />
                <ApplicationStatusBadge status={activeLoan.applicationStatus} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
              <div>
                <p className="text-slate-500">Requested Amount</p>
                <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                  {formatCurrency(activeLoan.requestedAmount)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Tenure</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {activeLoan.tenureMonths} months
                </p>
              </div>
              <div>
                <p className="text-slate-500">Proposed APR</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {Number(activeLoan.proposedInterestRate).toFixed(2)}%
                </p>
              </div>
              <div>
                <p className="text-slate-500">Submitted At</p>
                <p className="mt-1 font-medium text-slate-900">
                  {formatDateTime(activeLoan.createdAt)}
                </p>
              </div>
            </div>
          </div>

          {/* Decision Card */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
            <h3 className="text-sm font-semibold text-slate-900">Underwriting Decision</h3>

            {!activeLoan.decision ? (
              <div className="mt-3 flex items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">Decision Pending</p>
                  <p className="mt-0.5">
                    Your application is awaiting lender underwriting review.
                  </p>
                </div>
              </div>
            ) : (
              <div
                className={`mt-3 rounded-md border p-4 text-xs ${
                  activeLoan.decision.decision === 'APPROVED'
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : 'border-red-200 bg-red-50/70 text-red-950'
                }`}
              >
                <div className="flex items-center gap-2">
                  {activeLoan.decision.decision === 'APPROVED' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-700" />
                  )}
                  <span className="text-sm font-bold">
                    Decision: {activeLoan.decision.decision}
                  </span>
                </div>
                <p className="mt-2">
                  <span className="font-semibold">Reason: </span>
                  {activeLoan.decision.decisionReason}
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-black/10 pt-2.5 sm:grid-cols-3">
                  <div>
                    <span className="opacity-70">Reviewed By: </span>
                    <span className="font-medium">{activeLoan.decision.lenderName}</span>
                  </div>
                  <div>
                    <span className="opacity-70">Timestamp: </span>
                    <span className="font-medium">
                      {formatDateTime(activeLoan.decision.decisionTimestamp)}
                    </span>
                  </div>
                  <div>
                    <span className="opacity-70">Blockchain Status: </span>
                    <span className="font-mono font-medium">
                      {activeLoan.decision.blockchainStatus}
                      {activeLoan.decision.blockchainTransactionHash
                        ? ` (${truncateCidOrHash(activeLoan.decision.blockchainTransactionHash)})`
                        : ''}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
