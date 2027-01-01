import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  FileText,
  Landmark,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ErrorState,
  LoadingState,
  MetricCard,
} from '../components/common';
import {
  PortfolioCharts,
  RecentActivityFeed,
  RecentApplicationsTable,
} from '../components/dashboard';
import { useLending } from '../hooks';
import { formatCurrency } from '../utils/formatters';

export function OverviewPage() {
  const { applications, activities, metrics, isLoading, error, reloadData } = useLending();

  if (isLoading) return <LoadingState label="Loading lender portfolio overview..." />;
  if (error) return <ErrorState message={error} onRetry={reloadData} />;

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Lender Portfolio Overview
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Portfolio summary and underwriting queue
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/applications?status=PENDING"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-blue-800"
          >
            Review Pending ({metrics.pendingApplications})
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            to="/risk-analysis"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <Activity className="h-3.5 w-3.5 text-blue-700" />
            AI Risk Desk
          </Link>
          <Link
            to="/loans"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            <Wallet className="h-3.5 w-3.5 text-slate-600" />
            Disbursements &amp; Repayments
          </Link>
        </div>
      </div>

      {/* Application Counts Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total Applications"
          value={metrics.totalApplications}
          sublabel="All active & historical filings"
          icon={FileText}
          tone="blue"
        />
        <MetricCard
          label="Pending Applications"
          value={metrics.pendingApplications}
          sublabel="Awaiting lender decision"
          icon={Clock}
          tone="amber"
        />
        <MetricCard
          label="Approved Applications"
          value={metrics.approvedApplications}
          sublabel="Cleared underwriting criteria"
          icon={CheckCircle2}
          tone="green"
        />
        <MetricCard
          label="Rejected Applications"
          value={metrics.rejectedApplications}
          sublabel="Declined by credit desk"
          icon={XCircle}
          tone="red"
        />
      </div>

      {/* Capital Summary Row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <MetricCard
          label="Total Loan Amount Requested"
          value={formatCurrency(metrics.totalRequestedAmount)}
          sublabel={`Across ${metrics.totalApplications} borrower submissions`}
          icon={IndianRupee}
          tone="default"
        />
        <MetricCard
          label="Total Amount Disbursed"
          value={formatCurrency(metrics.totalDisbursedAmount)}
          sublabel={`Outstanding principal: ${formatCurrency(metrics.totalOutstandingBalance)}`}
          icon={Landmark}
          tone="blue"
        />
        <MetricCard
          label="Total Repayments Received"
          value={formatCurrency(metrics.totalRepaymentsReceived)}
          sublabel="Cumulative borrower settlements"
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      {/* Charts */}
      <PortfolioCharts applications={applications} />

      {/* Recent Applications & Activity */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <RecentApplicationsTable applications={applications} />
        </div>
        <div>
          <RecentActivityFeed activities={activities} />
        </div>
      </div>
    </div>
  );
}
