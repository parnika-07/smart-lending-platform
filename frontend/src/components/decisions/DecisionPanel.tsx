import { AlertCircle, CheckCircle2, Lock, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLending } from '../../hooks';
import type { LoanApplication } from '../../types';
import { formatCurrency, formatDateTime, truncateHash } from '../../utils/formatters';
import { ApplicationStatusBadge, ModalDialog, RiskCategoryBadge } from '../common';

export function DecisionPanel({ application }: { application: LoanApplication }) {
  const { submitDecision, pushToast } = useLending();
  const [dialogMode, setDialogMode] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openDialog = (mode: 'APPROVED' | 'REJECTED') => {
    setDialogMode(mode);
    setReason('');
    setValidationError(null);
  };

  const closeDialog = () => {
    if (isSubmitting) return;
    setDialogMode(null);
    setValidationError(null);
  };

  const handleConfirm = async () => {
    if (!dialogMode) return;
    const trimmed = reason.trim();
    if (!trimmed) {
      setValidationError('Decision reason is mandatory. Please provide underwriting justification.');
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);
    try {
      await submitDecision(application.id, dialogMode, trimmed);
      setDialogMode(null);
      setReason('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to submit decision.';
      setValidationError(msg);
      pushToast({
        title: 'Decision Submission Failed',
        description: msg,
        variant: 'ERROR',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFinalized = application.status !== 'PENDING' && application.decision !== null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Underwriting Loan Decision</h2>
          <p className="text-xs text-slate-500">Approve or reject application</p>
        </div>
        <ApplicationStatusBadge status={application.status} />
      </div>

      {isFinalized && application.decision ? (
        <div className="mt-4 space-y-4">
          <div
            className={`rounded-md border p-4 ${
              application.decision.status === 'APPROVED'
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-red-200 bg-red-50/70'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {application.decision.status === 'APPROVED' ? (
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-700" />
                ) : (
                  <XCircle className="h-4.5 w-4.5 text-red-700" />
                )}
                <span className="text-sm font-semibold text-slate-900">
                  Finalized: {application.decision.status}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                <Lock className="h-3 w-3" />
                Decision Locked
              </span>
            </div>

            <div className="mt-3 space-y-2 text-xs text-slate-700">
              <div>
                <span className="font-semibold text-slate-900">Decision Reason: </span>
                <span>{application.decision.reason}</span>
              </div>
              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">Decided By: </span>
                  <span className="font-medium text-slate-900">
                    {application.decision.lenderName} ({application.decision.lenderRole})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Timestamp: </span>
                  <span className="font-medium text-slate-900">
                    {formatDateTime(application.decision.decidedAt)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Demo Tx Ref: </span>
                  <span className="font-mono text-slate-800">
                    {truncateHash(application.decision.onChainTxPlaceholder)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {application.status === 'APPROVED' && (
            <div className="flex items-center justify-end rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <Link
                to="/loans"
                className="shrink-0 font-semibold text-blue-700 hover:text-blue-800 hover:underline"
              >
                Proceed to Loan Disbursement &rarr;
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-4">

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => openDialog('APPROVED')}
              className="inline-flex items-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve Application
            </button>
            <button
              type="button"
              onClick={() => openDialog('REJECTED')}
              className="inline-flex items-center gap-2 rounded-md border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 shadow-2xs transition-colors hover:bg-red-50"
            >
              <XCircle className="h-4 w-4" />
              Reject Application
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      <ModalDialog
        open={dialogMode !== null}
        onClose={closeDialog}
        title={
          dialogMode === 'APPROVED'
            ? 'Confirm Loan Application Approval'
            : 'Confirm Loan Application Rejection'
        }
        subtitle="Mandatory underwriting reason required before finalizing decision"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div>
              <p className="text-slate-500">Application ID</p>
              <p className="mt-0.5 font-mono font-semibold text-slate-900">{application.id}</p>
            </div>
            <div>
              <p className="text-slate-500">Borrower Name</p>
              <p className="mt-0.5 font-semibold text-slate-900">{application.borrowerName}</p>
            </div>
            <div>
              <p className="text-slate-500">Requested Amount</p>
              <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                {formatCurrency(application.requestedAmount)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">AI Risk Rating</p>
              <div className="mt-0.5">
                <RiskCategoryBadge category={application.aiRiskCategory} />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="decision-reason-input"
              className="block text-xs font-semibold text-slate-800"
            >
              Decision Reason <span className="text-red-600">*</span>
            </label>
            <textarea
              id="decision-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder={
                dialogMode === 'APPROVED'
                  ? 'e.g., Verified income stability, low DTI, and acceptable SHAP risk profile...'
                  : 'e.g., Excessive DTI ratio and unverified income documentation...'
              }
              className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            {validationError && (
              <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {validationError}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={closeDialog}
              disabled={isSubmitting}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 ${
                dialogMode === 'APPROVED'
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : 'bg-red-700 hover:bg-red-800'
              }`}
            >
              {isSubmitting
                ? 'Submitting...'
                : dialogMode === 'APPROVED'
                ? 'Confirm Approval'
                : 'Confirm Rejection'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
