import { AlertCircle, CheckCircle2, IndianRupee } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApplicationStatusBadge } from '../components/StatusBadges';
import { loanService } from '../services/loanService';
import type { LoanApplicationDto, RepaymentSummaryDto } from '../types/borrower';
import { formatCurrency, formatDateTime, truncateCidOrHash } from '../utils/formatters';

export function RepaymentPage() {
  const [loans, setLoans] = useState<LoanApplicationDto[]>([]);
  const [selectedRef, setSelectedRef] = useState('');
  const [summary, setSummary] = useState<RepaymentSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loanService
      .getMyApplications()
      .then((items) => {
        if (!active) return;
        setLoans(items);
        if (items.length > 0) setSelectedRef(items[0].applicationReference);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load loans.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedRef) return;
    let active = true;
    loanService
      .getRepaymentSummary(selectedRef)
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load repayments.');
      });
    return () => {
      active = false;
    };
  }, [selectedRef]);

  const paidPct =
    summary && summary.originalLoanAmount > 0
      ? Math.min(100, Math.round((Number(summary.totalRepaid) / Number(summary.originalLoanAmount)) * 100))
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Repayment History &amp; Balance
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Principal, repaid amount, and remaining balance
          </p>
        </div>

        {loans.length > 0 && (
          <select
            value={selectedRef}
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
          Loading repayment summary...
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      ) : !summary ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No active loan accounts found yet.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-blue-700" />
                <span className="font-mono text-sm font-bold text-slate-900">
                  {summary.applicationReference}
                </span>
              </div>
              <ApplicationStatusBadge status={summary.applicationStatus} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Original Loan Amount
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(summary.originalLoanAmount)}
                </p>
              </div>
              <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                  Amount Repaid
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-800 tabular-nums">
                  {formatCurrency(summary.totalRepaid)}
                </p>
              </div>
              <div className="rounded-md border border-blue-200 bg-blue-50/60 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                  Outstanding Balance
                </p>
                <p className="mt-1 text-xl font-bold text-blue-900 tabular-nums">
                  {formatCurrency(summary.outstandingBalance)}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-slate-600">
                <span>Repayment Progress</span>
                <span className="font-semibold tabular-nums">{paidPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Repayment History Table */}
          <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Repayment History</h2>
            </div>

            {summary.repayments.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-500">
                No repayments have been recorded for this loan yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Repayment ID</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Blockchain Status / Hash</th>
                      <th className="px-4 py-2.5">Note</th>
                      <th className="px-4 py-2.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.repayments.map((rep) => (
                      <tr key={rep.id}>
                        <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                          REP-{rep.id}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                          {formatCurrency(rep.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            {rep.repaymentStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                          {rep.blockchainStatus}
                          {rep.transactionHash ? ` · ${truncateCidOrHash(rep.transactionHash)}` : ''}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{rep.referenceNote || '—'}</td>
                        <td className="px-4 py-3 text-slate-500">
                          {formatDateTime(rep.repaymentDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
