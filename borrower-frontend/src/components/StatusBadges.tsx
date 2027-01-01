import type { ApplicationStatus, IdentityVerificationStatus, RiskCategory } from '../types/borrower';

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const styles: Record<ApplicationStatus, string> = {
    PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
    UNDER_REVIEW: 'border-blue-200 bg-blue-50 text-blue-800',
    APPROVED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    DISBURSEMENT_PENDING: 'border-amber-200 bg-amber-50 text-amber-800',
    DISBURSED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    ACTIVE: 'border-blue-200 bg-blue-50 text-blue-800',
    REPAID: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    REJECTED: 'border-red-200 bg-red-50 text-red-800',
    DEFAULTED: 'border-red-200 bg-red-50 text-red-800',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}

export function RiskCategoryBadge({ category }: { category: RiskCategory | null }) {
  if (!category) {
    return (
      <span className="inline-flex items-center rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
        ML Pending
      </span>
    );
  }

  const styles: Record<RiskCategory, string> = {
    LOW: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    MEDIUM: 'border-amber-200 bg-amber-50 text-amber-800',
    HIGH: 'border-red-200 bg-red-50 text-red-800',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold ${styles[category]}`}
    >
      {category} RISK
    </span>
  );
}

export function IdentityStatusBadge({ status }: { status: IdentityVerificationStatus | null }) {
  if (!status) return null;
  const styles: Record<IdentityVerificationStatus, string> = {
    DEMO_VERIFIED: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    PENDING_REVIEW: 'border-amber-200 bg-amber-50 text-amber-800',
    UNVERIFIED: 'border-slate-200 bg-slate-100 text-slate-700',
    FLAGGED: 'border-red-200 bg-red-50 text-red-800',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {status.replace('_', ' ')}
    </span>
  );
}
