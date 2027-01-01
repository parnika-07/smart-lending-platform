import { BrainCircuit, CheckCircle2 } from 'lucide-react';
import type { RiskAssessment } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { Badge, RiskCategoryBadge } from '../common';
import { ShapExplanationChart } from './ShapExplanationChart';

export function RiskAssessmentPanel({ assessment }: { assessment: RiskAssessment }) {
  const scorePercent = Math.min(100, Math.max(0, Math.round((assessment.creditRiskScore / 1000) * 100)));

  return (
    <div className="space-y-4">
      {/* Top Risk KPI Summary Card */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="rounded-md bg-blue-50 p-2.5 text-blue-700">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  AI Credit Risk Assessment
                </h2>
                <RiskCategoryBadge category={assessment.riskCategory} />
                {assessment.isIllustrativeDemoData && <Badge variant="blue">Sample Data</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Evaluated {formatDateTime(assessment.evaluatedAt)} · Model{' '}
                <span className="font-mono">{assessment.modelVersion}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Credit Risk Score
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {assessment.creditRiskScore}
                <span className="text-xs font-normal text-slate-400"> / 1000</span>
              </p>
            </div>
            <div className="h-9 w-px bg-slate-200" />
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Default Prob. (PD)
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums">
                {(assessment.probabilityOfDefault * 100).toFixed(1)}%
              </p>
            </div>
          </div>
        </div>

        {/* Score Meter */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs text-slate-600">
            <span>Credit Score Index</span>
            <span className="font-semibold tabular-nums">{scorePercent}th percentile</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                assessment.riskCategory === 'LOW'
                  ? 'bg-emerald-600'
                  : assessment.riskCategory === 'MEDIUM'
                  ? 'bg-amber-500'
                  : 'bg-red-600'
              }`}
              style={{ width: `${scorePercent}%` }}
            />
          </div>
        </div>

        {/* Model Summary & Influencing Factors */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Model Prediction Summary
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {assessment.predictionSummary}
            </p>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Key Influencing Factors
            </p>
            <ul className="mt-1.5 space-y-1.5">
              {assessment.keyInfluencingFactors.map((factor, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" />
                  <span>{factor}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* SHAP Visualization */}
      <ShapExplanationChart shap={assessment.shapExplanation} />
    </div>
  );
}
