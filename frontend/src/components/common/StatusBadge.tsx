import type {
  ApplicationStatus,
  DisbursementStatus,
  IdentityVerificationStatus,
  RiskCategory,
  TransactionStatus,
  TransactionType,
} from '../../types';

interface BadgeProps {
  children: React.ReactNode;
  variant: 'green' | 'red' | 'amber' | 'blue' | 'slate';
  dot?: boolean;
}

const VARIANT_CLASSES: Record<BadgeProps['variant'], string> = {
  green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

const DOT_CLASSES: Record<BadgeProps['variant'], string> = {
  green: 'bg-emerald-600',
  red: 'bg-red-600',
  amber: 'bg-amber-600',
  blue: 'bg-blue-600',
  slate: 'bg-slate-500',
};

export function Badge({ children, variant, dot = false }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium tracking-tight ${VARIANT_CLASSES[variant]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[variant]}`} />}
      {children}
    </span>
  );
}

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const map: Record<ApplicationStatus, { label: string; variant: BadgeProps['variant'] }> = {
    APPROVED: { label: 'Approved', variant: 'green' },
    REJECTED: { label: 'Rejected', variant: 'red' },
    PENDING: { label: 'Pending Review', variant: 'amber' },
  };
  const cfg = map[status];
  return (
    <Badge variant={cfg.variant} dot>
      {cfg.label}
    </Badge>
  );
}

export function RiskCategoryBadge({ category }: { category: RiskCategory | null }) {
  if (!category) {
    return <Badge variant="slate">ML PENDING</Badge>;
  }
  const map: Record<RiskCategory, { label: string; variant: BadgeProps['variant'] }> = {
    LOW: { label: 'LOW RISK', variant: 'green' },
    MEDIUM: { label: 'MEDIUM RISK', variant: 'amber' },
    HIGH: { label: 'HIGH RISK', variant: 'red' },
  };
  const cfg = map[category];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function IdentityBadge({ status }: { status: IdentityVerificationStatus }) {
  const map: Record<IdentityVerificationStatus, { label: string; variant: BadgeProps['variant'] }> =
    {
      VERIFIED: { label: 'Verified KYC', variant: 'green' },
      PENDING_REVIEW: { label: 'Pending Review', variant: 'amber' },
      FLAGGED: { label: 'Flagged', variant: 'red' },
    };
  const cfg = map[status];
  return (
    <Badge variant={cfg.variant} dot>
      {cfg.label}
    </Badge>
  );
}

export function DisbursementStatusBadge({ status }: { status: DisbursementStatus }) {
  const map: Record<DisbursementStatus, { label: string; variant: BadgeProps['variant'] }> = {
    DISBURSED: { label: 'Disbursed', variant: 'green' },
    NOT_DISBURSED: { label: 'Awaiting Disbursement', variant: 'amber' },
    FAILED: { label: 'Failed', variant: 'red' },
  };
  const cfg = map[status];
  return (
    <Badge variant={cfg.variant} dot>
      {cfg.label}
    </Badge>
  );
}

export function TransactionStatusBadge({ status }: { status: TransactionStatus }) {
  const map: Record<TransactionStatus, { label: string; variant: BadgeProps['variant'] }> = {
    SUCCESS: { label: 'Success', variant: 'green' },
    FAILED: { label: 'Failed', variant: 'red' },
    PENDING: { label: 'Pending', variant: 'amber' },
  };
  const cfg = map[status];
  return (
    <Badge variant={cfg.variant} dot>
      {cfg.label}
    </Badge>
  );
}

export function TransactionTypeBadge({ type }: { type: TransactionType }) {
  const map: Record<TransactionType, { label: string; variant: BadgeProps['variant'] }> = {
    LOAN_APPROVAL: { label: 'Loan Approval', variant: 'green' },
    LOAN_REJECTION: { label: 'Loan Rejection', variant: 'red' },
    DISBURSEMENT: { label: 'Disbursement', variant: 'blue' },
    REPAYMENT: { label: 'Repayment', variant: 'slate' },
  };
  const cfg = map[type];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
