import { ArrowUpRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ApplicationStatusBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  RiskCategoryBadge,
} from '../components/common';
import { RiskAssessmentPanel } from '../components/risk';
import { useLending } from '../hooks';
import type { RiskCategory } from '../types';
import { formatCurrency } from '../utils/formatters';

export function RiskAnalysisPage() {
  const {
    applications,
    riskAssessments,
    isLoading,
    error,
    reloadData,
    runRiskAssessment,
    pushToast,
  } = useLending();
  const [selectedAppId, setSelectedAppId] = useState<string>('');
  const [query, setQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskCategory | 'ALL'>('ALL');
  const [runningRisk, setRunningRisk] = useState(false);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applications.filter((app) => {
      if (riskFilter !== 'ALL' && app.aiRiskCategory !== riskFilter) return false;
      if (q) {
        return (
          app.id.toLowerCase().includes(q) ||
          app.borrowerName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [applications, query, riskFilter]);

  const effectiveSelectedAppId = filteredApps.some((a) => a.id === selectedAppId)
    ? selectedAppId
    : filteredApps[0]?.id ?? '';

  if (isLoading) return <LoadingState label="Loading AI credit risk assessments..." />;
  if (error) return <ErrorState message={error} onRetry={reloadData} />;

  const selectedApp = applications.find((a) => a.id === effectiveSelectedAppId);
  const selectedAssessment = selectedApp ? riskAssessments[selectedApp.id] : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            AI Credit Risk &amp; SHAP Explainability
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Model risk ratings and SHAP attributions
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Selector Queue */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-2xs lg:col-span-4">
          <div className="space-y-2.5 border-b border-slate-200 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by borrower or ID..."
                className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex gap-1.5">
              {(['ALL', 'LOW', 'MEDIUM', 'HIGH'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setRiskFilter(level)}
                  className={`flex-1 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    riskFilter === level
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[620px] divide-y divide-slate-100 overflow-y-auto">
            {filteredApps.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">
                No applications match your filter.
              </p>
            ) : (
              filteredApps.map((app) => {
                const isSelected = app.id === effectiveSelectedAppId;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSelectedAppId(app.id)}
                    className={`flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors ${
                      isSelected
                        ? 'border-l-2 border-blue-700 bg-blue-50/70'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {app.id}
                        </span>
                        <ApplicationStatusBadge status={app.status} />
                      </div>
                      <p className="mt-1 truncate text-xs font-medium text-slate-800">
                        {app.borrowerName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {formatCurrency(app.requestedAmount)} ·{' '}
                        {app.aiRiskScore !== null ? `Score ${app.aiRiskScore}` : 'ML Pending'}
                      </p>
                    </div>
                    <RiskCategoryBadge category={app.aiRiskCategory} />
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right SHAP & Risk Detail */}
        <div className="space-y-4 lg:col-span-8">
          {selectedApp && selectedAssessment ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
                <div>
                  <p className="text-xs text-slate-500">Selected Application Dossier</p>
                  <p className="text-sm font-semibold text-slate-900">
                    {selectedApp.borrowerName}{' '}
                    <span className="font-mono text-xs font-normal text-slate-500">
                      ({selectedApp.id})
                    </span>
                  </p>
                </div>
                <Link
                  to={`/applications/${selectedApp.id}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                >
                  Open Borrower &amp; Decision Page
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <RiskAssessmentPanel assessment={selectedAssessment} />
            </>
          ) : selectedApp ? (
            <EmptyState
              title="AI risk assessment not yet evaluated"
              description={`Run the Python ML credit-risk model on ${selectedApp.id} (${selectedApp.borrowerName}) to compute risk score and SHAP explanations.`}
              action={
                <button
                  type="button"
                  disabled={runningRisk}
                  onClick={async () => {
                    setRunningRisk(true);
                    try {
                      await runRiskAssessment(selectedApp.id);
                    } catch (err) {
                      pushToast({
                        title: 'ML Assessment Failed',
                        description:
                          err instanceof Error ? err.message : 'Unable to reach Python ML service.',
                        variant: 'ERROR',
                      });
                    } finally {
                      setRunningRisk(false);
                    }
                  }}
                  className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {runningRisk ? 'Running ML Model...' : 'Run AI Risk Assessment'}
                </button>
              }
            />
          ) : (
            <EmptyState
              title="No risk assessment selected"
              description="Select an application from the left queue to view its AI credit risk prediction and SHAP explanation."
            />
          )}
        </div>
      </div>
    </div>
  );
}
