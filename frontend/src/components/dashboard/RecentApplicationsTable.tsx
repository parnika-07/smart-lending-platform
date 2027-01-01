import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LoanApplication } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ApplicationStatusBadge, RiskCategoryBadge } from '../common';

export function RecentApplicationsTable({
  applications,
}: {
  applications: LoanApplication[];
}) {
  const recent = [...applications]
    .sort((a, b) => new Date(b.applicationDate).getTime() - new Date(a.applicationDate).getTime())
    .slice(0, 5);

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Recent Loan Applications</h2>
          <p className="text-xs text-slate-500">Latest submissions entering underwriting</p>
        </div>
        <Link
          to="/applications"
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-2.5">App ID</th>
              <th className="px-4 py-2.5">Borrower</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
              <th className="px-4 py-2.5">AI Risk</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {recent.map((app) => (
              <tr key={app.id} className="hover:bg-slate-50/80">
                <td className="px-4 py-3 font-mono font-medium text-slate-900">{app.id}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{app.borrowerName}</td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(app.requestedAmount)}
                </td>
                <td className="px-4 py-3">
                  <RiskCategoryBadge category={app.aiRiskCategory} />
                </td>
                <td className="px-4 py-3">
                  <ApplicationStatusBadge status={app.status} />
                </td>
                <td className="px-4 py-3 text-slate-500">{formatDate(app.applicationDate)}</td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/applications/${app.id}`}
                    className="font-medium text-blue-700 hover:text-blue-800 hover:underline"
                  >
                    Review
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
