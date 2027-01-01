import { CheckCircle2, Send, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLending } from '../../hooks';
import type { LoanApplication } from '../../types';
import { formatCurrency, formatDateTime, truncateHash } from '../../utils/formatters';
import {
  ApplicationStatusBadge,
  DisbursementStatusBadge,
  EmptyState,
  ModalDialog,
} from '../common';

export function DisbursementSection() {
  const { applications, initiateDisbursement, pushToast } = useLending();
  const [selectedApp, setSelectedApp] = useState<LoanApplication | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirmDisbursement = async () => {
    if (!selectedApp) return;
    setIsSubmitting(true);
    try {
      await initiateDisbursement(selectedApp.id);
      setSelectedApp(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Disbursement failed.';
      pushToast({
        title: 'Disbursement Blocked',
        description: msg,
        variant: 'ERROR',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (applications.length === 0) {
    return (
      <EmptyState
        title="No applications available"
        description="Approved loan applications will appear here for lender disbursement."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Loan Disbursement Queue &amp; Settlement Status
          </h2>
          <p className="text-xs text-slate-500">
            Approved applications ready for disbursement
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-2.5">App ID</th>
                <th className="px-4 py-2.5">Borrower</th>
                <th className="px-4 py-2.5 text-right">Approved Amount</th>
                <th className="px-4 py-2.5">Approval Status</th>
                <th className="px-4 py-2.5">Disbursement Status</th>
                <th className="px-4 py-2.5">Tx Hash (Placeholder) / Timestamp</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {applications.map((app) => {
                const isApproved = app.status === 'APPROVED';
                const isDisbursed = app.disbursement?.status === 'DISBURSED';
                const canDisburse = isApproved && !isDisbursed;

                return (
                  <tr key={app.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-medium">
                      <Link
                        to={`/applications/${app.id}`}
                        className="text-blue-700 hover:underline"
                      >
                        {app.id}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{app.borrowerName}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {isApproved ? formatCurrency(app.requestedAmount) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <ApplicationStatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3">
                      {isDisbursed ? (
                        <DisbursementStatusBadge status="DISBURSED" />
                      ) : isApproved ? (
                        <DisbursementStatusBadge status="NOT_DISBURSED" />
                      ) : (
                        <span className="text-slate-400">Blocked ({app.status})</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {isDisbursed && app.disbursement ? (
                        <div>
                          <p className="font-mono text-[11px] text-slate-800">
                            {truncateHash(app.disbursement.transactionHashPlaceholder)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatDateTime(app.disbursement.timestamp)} ·{' '}
                            {formatCurrency(app.disbursement.disbursedAmount)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">Not yet executed</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isDisbursed ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Settled
                        </span>
                      ) : canDisburse ? (
                        <button
                          type="button"
                          onClick={() => setSelectedApp(app)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-blue-800"
                        >
                          <Send className="h-3 w-3" />
                          Initiate Disbursement
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title={`Disbursement blocked: application status is ${app.status}`}
                          className="inline-flex cursor-not-allowed items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-400"
                        >
                          <ShieldAlert className="h-3 w-3" />
                          Ineligible
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Disbursement Confirmation Dialog */}
      <ModalDialog
        open={selectedApp !== null}
        onClose={() => !isSubmitting && setSelectedApp(null)}
        title="Confirm Loan Disbursement (Simulated)"
        subtitle="Verify approved principal before generating demo disbursement transaction"
      >
        {selectedApp && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Application ID</p>
                <p className="mt-0.5 font-mono font-semibold text-slate-900">{selectedApp.id}</p>
              </div>
              <div>
                <p className="text-slate-500">Borrower</p>
                <p className="mt-0.5 font-semibold text-slate-900">{selectedApp.borrowerName}</p>
              </div>
              <div>
                <p className="text-slate-500">Approved Amount</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                  {formatCurrency(selectedApp.requestedAmount)}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Loan Tenure</p>
                <p className="mt-0.5 font-semibold text-slate-900">
                  {selectedApp.tenureMonths} months @ {selectedApp.proposedInterestRate}% APR
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                disabled={isSubmitting}
                className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDisbursement}
                disabled={isSubmitting}
                className="rounded-md bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {isSubmitting ? 'Processing...' : 'Confirm Simulated Disbursement'}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
