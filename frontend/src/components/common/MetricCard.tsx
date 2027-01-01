import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  tone?: 'default' | 'blue' | 'green' | 'amber' | 'red';
}

const ICON_TONE: Record<NonNullable<MetricCardProps['tone']>, string> = {
  default: 'bg-slate-100 text-slate-700',
  blue: 'bg-blue-50 text-blue-700',
  green: 'bg-emerald-50 text-emerald-700',
  amber: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
};

export function MetricCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'default',
}: MetricCardProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs transition-colors hover:border-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
          {sublabel && <p className="mt-1 truncate text-xs text-slate-500">{sublabel}</p>}
        </div>
        <div className={`shrink-0 rounded-md p-2 ${ICON_TONE[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
