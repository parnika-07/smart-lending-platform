import { AlertCircle, Calendar, CheckCircle2, IndianRupee } from 'lucide-react';
import { useState } from 'react';
import { useLending } from '../../hooks';
import { repaymentService } from '../../services';
import type { LoanAccount } from '../../types';
import { formatCurrency, formatDate, formatDateTime, truncateHash } from '../../utils/formatters';
import { Badge, EmptyState, ModalDialog } from '../common';

export function RepaymentSection() {
  const { loanAccounts, recordRepayment, pushToast } = useLending();
  const accounts = Object.values(loanAccounts);

  const [selectedId, setSelectedId] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const effectiveSelectedId =
    selectedId && loanAccounts[selectedId] ? selectedId : accounts[0]?.applicationId ?? '';

  const activeLoan: LoanAccount | undefined = loanAccounts[effectiveSelectedId] ?? accounts[0];

  if (accounts.length === 0 || !activeLoan) {
    return (
      <EmptyState
        title="No disbursed loans to manage"
        description="Once an approved application is disbursed, its repayment schedule and balance tracking will appear here."
      />
    );
  }

  const paidPct =
    activeLoan.originalAmount > 0
      ? Math.min(100, Math.round((activeLoan.amountRepaid / activeLoan.originalAmount) * 100))
      : 0;

  const openRepaymentModal = () => {
    setAmountInput('');
    setNoteInput('');
    setValidationError(null);
    setConfirmStep(false);
    setModalOpen(true);
  };

  const handleValidateAndProceed = () => {
    const parsed = Number(amountInput);
    const err = repaymentService.validateRepaymentAmount(parsed, activeLoan.outstandingBalance);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    setConfirmStep(true);
  };

  const handleConfirmRepayment = async () => {
    const parsed = Number(amountInput);
    setIsSubmitting(true);
    try {
      await recordRepayment(activeLoan.applicationId, parsed, noteInput);
      setModalOpen(false);
      setConfirmStep(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to record repayment.';
      setValidationError(msg);
      setConfirmStep(false);
      pushToast({
        title: 'Repayment Validation Error',
        description: msg,
        variant: 'ERROR',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Left Loan Account List */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Active &amp; Settled Loans</h3>
          <p className="text-xs text-slate-500">{accounts.length} disbursed accounts</p>
        </div>
        <div className="divide-y divide-slate-100">
          {accounts.map((acc) => {
            const isSelected = acc.applicationId === activeLoan.applicationId;
            const settled = acc.outstandingBalance === 0;
            return (
              <button
                key={acc.applicationId}
                type="button"
                onClick={() => setSelectedId(acc.applicationId)}
                className={`flex w-full items-start justify-between px-4 py-3 text-left transition-colors ${
                  isSelected ? 'bg-blue-50/80 border-l-2 border-blue-700' : 'hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs font-semibold text-slate-900">
                    {acc.applicationId}
                  </p>
                  <p className="truncate text-xs text-slate-600">{acc.borrowerName}</p>
                  <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    Repaid {formatCurrency(acc.amountRepaid)} / {formatCurrency(acc.originalAmount)}
                  </p>
                </div>
                <Badge variant={settled ? 'green' : 'blue'}>
                  {settled ? 'Settled' : `${formatCurrency(acc.outstandingBalance)} due`}
                </Badge>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Selected Loan Repayment Workspace */}
      <div className="space-y-4 lg:col-span-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {activeLoan.borrowerName}
                </h2>
                <span className="font-mono text-xs text-slate-500">
                  ({activeLoan.applicationId})
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeLoan.tenureMonths} months @ {activeLoan.interestRateAnnual}% APR · Next due:{' '}
                {activeLoan.nextDueDate ? formatDate(activeLoan.nextDueDate) : 'Fully Settled'}
              </p>
            </div>

            <button
              type="button"
              onClick={openRepaymentModal}
              disabled={activeLoan.outstandingBalance <= 0}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
            >
              <IndianRupee className="h-3.5 w-3.5" />
              {activeLoan.outstandingBalance <= 0 ? 'Loan Fully Repaid' : 'Record Repayment'}
            </button>
          </div>

          {/* Financial Summary */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Original Loan Amount
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                {formatCurrency(activeLoan.originalAmount)}
              </p>
            </div>
            <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-700">
                Amount Repaid
              </p>
              <p className="mt-1 text-lg font-bold text-emerald-800 tabular-nums">
                {formatCurrency(activeLoan.amountRepaid)}
              </p>
            </div>
            <div className="rounded-md border border-blue-200 bg-blue-50/50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-blue-700">
                Outstanding Balance
              </p>
              <p className="mt-1 text-lg font-bold text-blue-900 tabular-nums">
                {formatCurrency(activeLoan.outstandingBalance)}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-xs text-slate-600">
              <span>Amortization Progress</span>
              <span className="font-semibold tabular-nums">{paidPct}% repaid</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${paidPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Repayment Schedule */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-900">Repayment Schedule</h3>
            </div>
            <span className="text-xs text-slate-500">
              {activeLoan.schedule.length} scheduled installments shown
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2">Installment</th>
                  <th className="px-4 py-2">Due Date</th>
                  <th className="px-4 py-2 text-right">Scheduled</th>
                  <th className="px-4 py-2 text-right">Paid</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeLoan.schedule.map((item) => (
                  <tr key={item.installmentNumber}>
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900">
                      #{item.installmentNumber}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{formatDate(item.dueDate)}</td>
                    <td className="px-4 py-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatCurrency(item.scheduledAmount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium text-emerald-700 tabular-nums">
                      {formatCurrency(item.paidAmount)}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={
                          item.status === 'PAID'
                            ? 'green'
                            : item.status === 'PARTIAL' || item.status === 'DUE'
                            ? 'amber'
                            : 'slate'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Repayment History */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-200 px-5 py-3">
            <h3 className="text-sm font-semibold text-slate-900">Recorded Repayment History</h3>
          </div>
          {activeLoan.repayments.length === 0 ? (
            <p className="px-5 py-6 text-center text-xs text-slate-500">
              No repayments recorded yet for this loan account.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {activeLoan.repayments.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="font-mono font-semibold text-slate-900">{rep.id}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-600">{rep.referenceNote}</span>
                    </div>
                    <p className="mt-0.5 pl-5 font-mono text-[11px] text-slate-400">
                      Tx: {truncateHash(rep.transactionHashPlaceholder)} ·{' '}
                      {formatDateTime(rep.timestamp)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-emerald-700 tabular-nums">
                      +{formatCurrency(rep.amount)}
                    </span>
                    <Badge variant="green">{rep.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Record Repayment Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => !isSubmitting && setModalOpen(false)}
        title={confirmStep ? 'Confirm Repayment Recording' : 'Record Loan Repayment'}
        subtitle={`${activeLoan.applicationId} · ${activeLoan.borrowerName}`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="text-slate-600">Outstanding Balance</span>
            <span className="text-sm font-bold text-slate-900 tabular-nums">
              {formatCurrency(activeLoan.outstandingBalance)}
            </span>
          </div>

          {!confirmStep ? (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="repayment-amount-input"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Repayment Amount (INR) <span className="text-red-600">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {activeLoan.schedule.find((s) => s.status !== 'PAID') && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextItem = activeLoan.schedule.find((s) => s.status !== 'PAID');
                          if (nextItem) {
                            const remainingForInstallment = Math.min(
                              activeLoan.outstandingBalance,
                              Math.max(0, nextItem.scheduledAmount - nextItem.paidAmount)
                            );
                            setAmountInput(String(remainingForInstallment));
                            setValidationError(null);
                          }
                        }}
                        className="text-[11px] font-medium text-blue-700 hover:underline"
                      >
                        Fill Next Installment
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAmountInput(String(activeLoan.outstandingBalance));
                        setValidationError(null);
                      }}
                      className="text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      Pay Full Balance
                    </button>
                  </div>
                </div>
                <input
                  id="repayment-amount-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Enter amount (must be > 0 and <= outstanding balance)"
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
                />
                {validationError && (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-700">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {validationError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="repayment-note-input"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Reference Note (Optional)
                </label>
                <input
                  id="repayment-note-input"
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="e.g., Wire settlement ref #4820 or Installment #3"
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleValidateAndProceed}
                  className="rounded-md bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Review &amp; Confirm
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-md border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-950">
                <p>
                  You are recording a repayment of{' '}
                  <strong className="tabular-nums">
                    {formatCurrency(Number(amountInput))}
                  </strong>{' '}
                  for <strong>{activeLoan.borrowerName}</strong>.
                </p>
                <p className="mt-1">
                  New projected outstanding balance:{' '}
                  <strong className="tabular-nums">
                    {formatCurrency(
                      Math.max(0, activeLoan.outstandingBalance - Number(amountInput))
                    )}
                  </strong>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setConfirmStep(false)}
                  disabled={isSubmitting}
                  className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRepayment}
                  disabled={isSubmitting}
                  className="rounded-md bg-emerald-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {isSubmitting ? 'Recording...' : 'Confirm Repayment'}
                </button>
              </div>
            </>
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
