import { CheckCircle2, Clock, IndianRupee, ShieldAlert, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LenderActivity } from '../../types';
import { formatDateTime } from '../../utils/formatters';

const CATEGORY_ICON: Record<
  LenderActivity['category'],
  { icon: typeof CheckCircle2; color: string }
> = {
  APPROVAL: { icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
  REJECTION: { icon: XCircle, color: 'text-red-600 bg-red-50' },
  DISBURSEMENT: { icon: IndianRupee, color: 'text-blue-700 bg-blue-50' },
  REPAYMENT: { icon: Clock, color: 'text-slate-700 bg-slate-100' },
  RISK_REVIEW: { icon: ShieldAlert, color: 'text-amber-600 bg-amber-50' },
};

export function RecentActivityFeed({ activities }: { activities: LenderActivity[] }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
      <div className="border-b border-slate-200 px-5 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">Recent Lender Activity</h2>
        <p className="text-xs text-slate-500">Session audit log of lender actions</p>
      </div>
      <div className="divide-y divide-slate-100">
        {activities.slice(0, 6).map((act) => {
          const cfg = CATEGORY_ICON[act.category];
          const Icon = cfg.icon;
          return (
            <div key={act.id} className="flex items-start gap-3 px-5 py-3">
              <div className={`mt-0.5 shrink-0 rounded-md p-1.5 ${cfg.color}`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {act.actionTitle}
                  </p>
                  <Link
                    to={`/applications/${act.applicationId}`}
                    className="shrink-0 font-mono text-[11px] font-medium text-blue-700 hover:underline"
                  >
                    {act.applicationId}
                  </Link>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">{act.description}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  {formatDateTime(act.timestamp)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
