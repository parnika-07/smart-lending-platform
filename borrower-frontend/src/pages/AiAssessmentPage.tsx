import { AlertCircle, BrainCircuit, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { RiskCategoryBadge } from '../components/StatusBadges';
import { loanService, type RiskAssessmentLookupResult } from '../services/loanService';
import type { LoanApplicationDto } from '../types/borrower';
import { formatDateTime } from '../utils/formatters';

export function AiAssessmentPage() {
  const [loans, setLoans] = useState<LoanApplicationDto[]>([]);
  const [selectedRef, setSelectedRef] = useState('');
  const [lookup, setLookup] = useState<RiskAssessmentLookupResult | null>(null);
  const [loadingLoans, setLoadingLoans] = useState(true);
  const [loadingRisk, setLoadingRisk] = useState(false);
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
        if (active) setError(err instanceof Error ? err.message : 'Unable to load applications.');
      })
      .finally(() => {
        if (active) setLoadingLoans(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedRef) return;
    let active = true;
    setLoadingRisk(true);
    setError(null);
    loanService
      .getRiskAssessmentSafe(selectedRef)
      .then((result) => {
        if (active) setLookup(result);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to retrieve AI assessment.');
        }
      })
      .finally(() => {
        if (active) setLoadingRisk(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRef]);

  const assessment = lookup?.assessment ?? null;
  const shapData = assessment
    ? [...assessment.shapExplanation].sort(
        (a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value)
      )
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            AI Credit Risk Assessment &amp; SHAP Explanation
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Credit risk score and SHAP feature impact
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
                {l.applicationReference} — {l.loanPurpose}
              </option>
            ))}
          </select>
        )}
      </div>

      {loadingLoans || loadingRisk ? (
        <div className="rounded-lg border border-slate-200 bg-white py-14 text-center text-xs text-slate-500">
          Loading AI risk assessment...
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : loans.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          Submit a loan application first to view your AI credit risk assessment.
        </div>
      ) : lookup?.status !== 'AVAILABLE' || !assessment ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-6">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="text-sm font-semibold text-amber-950">
                {lookup?.status === 'ML_UNAVAILABLE'
                  ? 'ML Service Currently Unavailable'
                  : 'AI Assessment Pending'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-900">
                {lookup?.message}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Risk Score & Category Summary */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-start gap-3">
                <div className="rounded-md bg-blue-50 p-2.5 text-blue-700">
                  <BrainCircuit className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900">
                      Assessment for {assessment.applicationReference}
                    </h2>
                    <RiskCategoryBadge category={assessment.riskCategory} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Model <span className="font-mono">{assessment.modelVersion}</span> · Evaluated{' '}
                    {formatDateTime(assessment.createdAt)}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Risk Score
                </p>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">
                  {Number(assessment.riskScore).toFixed(4)}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-md border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-700">
              <span className="font-semibold text-slate-900">Prediction Summary: </span>
              {assessment.predictionSummary}
            </div>
          </div>

          {/* SHAP Explanation Horizontal Bar Chart */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  SHAP Feature Contributions
                </h3>
                <p className="text-xs text-slate-500">
                  Positive values increase predicted default risk; negative values reduce risk
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-red-600" />
                  Increases Risk
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                  Reduces Risk
                </span>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={shapData} layout="vertical" margin={{ left: 20, right: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    type="category"
                    dataKey="feature_name"
                    width={150}
                    tick={{ fontSize: 11, fill: '#1e293b' }}
                  />
                  <ReferenceLine x={0} stroke="#475569" strokeWidth={1.5} />
                  <Tooltip />
                  <Bar dataKey="shap_value" barSize={18} radius={[3, 3, 3, 3]}>
                    {shapData.map((entry) => (
                      <Cell
                        key={entry.feature_name}
                        fill={Number(entry.shap_value) >= 0 ? '#dc2626' : '#059669'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
