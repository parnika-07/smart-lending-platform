import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SHAPExplanation } from '../../types';

export function ShapExplanationChart({ shap }: { shap: SHAPExplanation }) {
  const chartData = [...shap.features].sort(
    (a, b) => Math.abs(b.shapValue) - Math.abs(a.shapValue)
  );

  const maxAbs = Math.max(
    0.05,
    ...chartData.map((item) => Math.abs(item.shapValue))
  );
  const domainBound = Number((maxAbs * 1.2).toFixed(3));

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            SHAP Feature Contribution Analysis
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">{shap.explanationSummary}</p>
        </div>

        {/* Explicit Legend */}
        <div className="flex flex-wrap items-center gap-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-red-600" />
            Positive (+): Increases Default Risk
          </span>
          <span className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Negative (−): Reduces Default Risk
          </span>
        </div>
      </div>

      {/* Baseline vs Output summary */}
      <div className="mb-4 grid grid-cols-2 gap-3 rounded-md border border-slate-100 bg-slate-50/70 p-3 text-xs sm:grid-cols-3">
        <div>
          <p className="text-slate-500">Cohort Baseline PD</p>
          <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
            {(shap.baseValue * 100).toFixed(1)}%
          </p>
        </div>
        <div>
          <p className="text-slate-500">Predicted Output PD</p>
          <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
            {(shap.outputValue * 100).toFixed(1)}%
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className="text-slate-500">Model Engine</p>
          <p className="mt-0.5 truncate font-mono font-medium text-slate-800">
            {shap.modelVersion}
          </p>
        </div>
      </div>

      {/* Horizontal Bar Chart */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 6, right: 24, left: 16, bottom: 6 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
            <XAxis
              type="number"
              domain={[-domainBound, domainBound]}
              tick={{ fontSize: 11, fill: '#64748b' }}
              tickFormatter={(v: number) => (v > 0 ? `+${v.toFixed(3)}` : v.toFixed(3))}
              axisLine={{ stroke: '#cbd5e1' }}
            />
            <YAxis
              type="category"
              dataKey="featureLabel"
              width={155}
              tick={{ fontSize: 11, fill: '#1e293b' }}
              axisLine={false}
              tickLine={false}
            />
            <ReferenceLine x={0} stroke="#475569" strokeWidth={1.5} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#ffffff',
                borderColor: '#cbd5e1',
                borderRadius: '6px',
                fontSize: '12px',
              }}
              formatter={(
                value: unknown,
                _name: unknown,
                item: {
                  payload?: {
                    featureValue?: string;
                    impactDirection?: string;
                  };
                }
              ) => {
                const num = Number(value);
                const formatted = num > 0 ? `+${num.toFixed(4)}` : num.toFixed(4);
                const dir =
                  item?.payload?.impactDirection === 'INCREASES_RISK'
                    ? 'Increases Risk'
                    : 'Reduces Risk';
                return [
                  `${formatted} (${dir}) · Input: ${item?.payload?.featureValue ?? ''}`,
                  'SHAP Contribution',
                ];
              }}
            />
            <Bar dataKey="shapValue" radius={[3, 3, 3, 3]} barSize={18}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.featureName}
                  fill={entry.shapValue >= 0 ? '#dc2626' : '#059669'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Feature Contribution Breakdown Table */}
      <div className="mt-4 overflow-x-auto border-t border-slate-100 pt-3">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-1.5 pr-3">Feature</th>
              <th className="py-1.5 pr-3">Observed Value</th>
              <th className="py-1.5 pr-3">Effect</th>
              <th className="py-1.5 text-right">SHAP Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {chartData.map((feat) => {
              const increases = feat.shapValue >= 0;
              return (
                <tr key={feat.featureName}>
                  <td className="py-2 pr-3 font-medium text-slate-800">{feat.featureLabel}</td>
                  <td className="py-2 pr-3 font-mono text-slate-600">{feat.featureValue}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`inline-flex rounded px-1.5 py-0.5 text-[11px] font-medium ${
                        increases
                          ? 'bg-red-50 text-red-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {increases ? 'Increases Risk' : 'Reduces Risk'}
                    </span>
                  </td>
                  <td
                    className={`py-2 text-right font-mono font-semibold tabular-nums ${
                      increases ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {increases ? `+${feat.shapValue.toFixed(4)}` : feat.shapValue.toFixed(4)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
