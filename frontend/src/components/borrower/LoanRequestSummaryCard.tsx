import type { BorrowerHistoricalRepayment, LoanAccount, LoanApplication } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ApplicationStatusBadge, Badge } from '../common';

export function LoanRequestSummaryCard({
  application,
  historicalRepayments,
  activeLoanAccount,
}: {
  application: LoanApplication;
  historicalRepayments: BorrowerHistoricalRepayment[];
  activeLoanAccount?: LoanAccount;
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Loan Request Parameters</h3>
            <p className="text-xs text-slate-500">{application.purpose}</p>
          </div>
          <ApplicationStatusBadge status={application.status} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
          <div>
            <p className="text-slate-500">Requested Amount</p>
            <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
              {formatCurrency(application.requestedAmount)}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Loan Tenure</p>
            <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
              {application.tenureMonths} months
            </p>
          </div>
          <div>
            <p className="text-slate-500">Proposed APR</p>
            <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
              {application.proposedInterestRate.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-slate-500">Application Date</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {formatDate(application.applicationDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Repayment History (Active Loan + Prior Historical Records) */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <h3 className="text-sm font-semibold text-slate-900">Repayment History</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Prior platform installments and current loan settlements
        </p>

        {activeLoanAccount && activeLoanAccount.repayments.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Current Loan Repayments ({activeLoanAccount.applicationId})
            </p>
            <div className="divide-y divide-slate-100 rounded-md border border-slate-200 text-xs">
              {activeLoanAccount.repayments.map((rep) => (
                <div key={rep.id} className="flex items-center justify-between px-3 py-2">
                  <div>
                    <span className="font-mono font-medium text-slate-900">{rep.id}</span>
                    <span className="ml-2 text-slate-500">{formatDate(rep.timestamp)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      {formatCurrency(rep.amount)}
                    </span>
                    <Badge variant="green">{rep.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Historical Reference Repayments
          </p>
          {historicalRepayments.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
              No prior historical repayment records on file for this borrower.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-md border border-slate-200 text-xs">
              {historicalRepayments.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-3 py-2">
                  <div>
                    <span className="font-mono font-medium text-slate-800">
                      {item.referenceLoanId}
                    </span>
                    <span className="ml-2 text-slate-500">Due {formatDate(item.dueDate)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(item.amount)}
                    </span>
                    <Badge
                      variant={
                        item.status === 'ON_TIME'
                          ? 'green'
                          : item.status === 'LATE'
                          ? 'amber'
                          : 'red'
                      }
                    >
                      {item.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
