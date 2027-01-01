import { ArrowLeft, BrainCircuit, FileUser, Scale } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BorrowerProfileCard, LoanRequestSummaryCard } from '../components/borrower';
import {
  ApplicationStatusBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  RiskCategoryBadge,
} from '../components/common';
import { DecisionPanel } from '../components/decisions';
import { RiskAssessmentPanel } from '../components/risk';
import { useLending } from '../hooks';
import { formatCurrency } from '../utils/formatters';

type DetailTab = 'overview' | 'risk' | 'decision';

export function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const {
    applications,
    borrowers,
    riskAssessments,
    loanAccounts,
    isLoading,
    error,
    reloadData,
    runRiskAssessment,
    pushToast,
  } = useLending();

  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [runningRisk, setRunningRisk] = useState(false);

  if (isLoading) return <LoadingState label="Loading application dossier..." />;
  if (error) return <ErrorState message={error} onRetry={reloadData} />;

  const application = applications.find((a) => a.id === id);

  if (!application) {
    return (
      <EmptyState
        title="Application not found"
        description={`No loan application matching ID "${id ?? ''}" exists in the current session.`}
        action={
          <Link
            to="/applications"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Applications
          </Link>
        }
      />
    );
  }

  const borrower = borrowers[application.borrowerId];
  const assessment = riskAssessments[application.id];
  const activeLoanAccount = loanAccounts[application.id];

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/applications"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Loan Applications
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {application.borrowerName}
            </h1>
            <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
              {application.id}
            </span>
            <ApplicationStatusBadge status={application.status} />
            <RiskCategoryBadge category={application.aiRiskCategory} />
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Requested {formatCurrency(application.requestedAmount)} · {application.tenureMonths}{' '}
            months · {application.purpose}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'overview'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileUser className="h-3.5 w-3.5" />
            Borrower &amp; Loan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('risk')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'risk'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BrainCircuit className="h-3.5 w-3.5" />
            AI Risk &amp; SHAP
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('decision')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'decision'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            Decision
          </button>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-7">
              {borrower ? (
                <BorrowerProfileCard borrower={borrower} />
              ) : (
                <EmptyState
                  title="Borrower dossier unavailable"
                  description="Borrower profile details could not be resolved."
                />
              )}
            </div>
            <div className="space-y-5 xl:col-span-5">
              <LoanRequestSummaryCard
                application={application}
                historicalRepayments={borrower?.historicalRepayments ?? []}
                activeLoanAccount={activeLoanAccount}
              />
              <DecisionPanel application={application} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'risk' && (
        <div className="space-y-5">
          {assessment ? (
            <RiskAssessmentPanel assessment={assessment} />
          ) : (
            <EmptyState
              title="AI risk assessment pending"
              description="No risk prediction or SHAP explanation has been returned for this application yet."
              action={
                <button
                  type="button"
                  disabled={runningRisk}
                  onClick={async () => {
                    setRunningRisk(true);
                    try {
                      await runRiskAssessment(application.id);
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
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <BrainCircuit className="h-3.5 w-3.5" />
                  {runningRisk ? 'Running ML Model...' : 'Run AI Risk Assessment'}
                </button>
              }
            />
          )}
          <DecisionPanel application={application} />
        </div>
      )}

      {activeTab === 'decision' && (
        <div className="space-y-5">
          <DecisionPanel application={application} />
          {assessment && <RiskAssessmentPanel assessment={assessment} />}
        </div>
      )}
    </div>
  );
}
