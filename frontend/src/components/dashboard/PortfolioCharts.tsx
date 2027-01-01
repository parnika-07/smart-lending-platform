import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { LoanApplication } from '../../types';
import { formatCompactCurrency, formatCurrency } from '../../utils/formatters';

interface PortfolioChartsProps {
  applications: LoanApplication[];
}

const STATUS_COLORS: Record<'APPROVED' | 'PENDING' | 'REJECTED', string> = {
  APPROVED: '#15803d',
  PENDING: '#d97706',
  REJECTED: '#dc2626',
};

export function PortfolioCharts({ applications }: PortfolioChartsProps) {
  const trendData = useMemo(() => {
    const monthOrder = ['Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026', 'Dec 2026'];
    const grouped: Record<string, { month: string; volume: number; count: number }> = {};

    monthOrder.forEach((m) => {
      grouped[m] = { month: m, volume: 0, count: 0 };
    });

    applications.forEach((app) => {
      const date = new Date(app.applicationDate);
      const label = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        year: 'numeric',
      }).format(date);

      if (!grouped[label]) {
        grouped[label] = { month: label, volume: 0, count: 0 };
      }
      grouped[label].volume += app.requestedAmount;
      grouped[label].count += 1;
    });

    return Object.values(grouped);
  }, [applications]);

  const statusDistribution = useMemo(() => {
    const approved = applications.filter((a) => a.status === 'APPROVED').length;
    const pending = applications.filter((a) => a.status === 'PENDING').length;
    const rejected = applications.filter((a) => a.status === 'REJECTED').length;

    return [
      { name: 'Approved', key: 'APPROVED' as const, value: approved },
      { name: 'Pending', key: 'PENDING' as const, value: pending },
      { name: 'Rejected', key: 'REJECTED' as const, value: rejected },
    ];
  }, [applications]);

  const totalCount = applications.length || 1;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      {/* Loan Application Trends */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Loan Application Volume Trend
            </h2>
            <p className="text-xs text-slate-500">
              Monthly requested principal derived from active underwriting cohort
            </p>
          </div>
          <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            INR Volume
          </span>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1d4ed8" stopOpacity={0.16} />
                  <stop offset="95%" stopColor="#1d4ed8" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={{ stroke: '#e2e8f0' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatCompactCurrency(v)}
                tick={{ fontSize: 12, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={62}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '6px',
                  fontSize: '12px',
                }}
                formatter={(value: unknown, _name: unknown, item: { payload?: { count?: number } }) => [
                  `${formatCurrency(Number(value))} (${item?.payload?.count ?? 0} apps)`,
                  'Requested Volume',
                ]}
              />
              <Area
                type="monotone"
                dataKey="volume"
                stroke="#1d4ed8"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#volumeFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Status Distribution */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Application Status Distribution
          </h2>
          <p className="text-xs text-slate-500">Live cohort breakdown</p>
        </div>

        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusDistribution}
                dataKey="value"
                nameKey="name"
                innerRadius={52}
                outerRadius={76}
                paddingAngle={3}
              >
                {statusDistribution.map((entry) => (
                  <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '6px',
                  fontSize: '12px',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-2 space-y-2 border-t border-slate-100 pt-3">
          {statusDistribution.map((item) => {
            const pct = Math.round((item.value / totalCount) * 100);
            return (
              <div key={item.key} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: STATUS_COLORS[item.key] }}
                  />
                  <span className="font-medium text-slate-700">{item.name}</span>
                </div>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {item.value}{' '}
                  <span className="font-normal text-slate-400">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
