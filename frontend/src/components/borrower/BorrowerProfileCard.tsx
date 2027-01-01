import {
  Briefcase,
  Building2,
  FileCheck2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { Borrower } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Badge, IdentityBadge } from '../common';

export function BorrowerProfileCard({ borrower }: { borrower: Borrower }) {
  const dtiPct =
    borrower.monthlyIncome > 0
      ? ((borrower.existingMonthlyObligations / borrower.monthlyIncome) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-900 text-sm font-semibold text-white">
              {borrower.fullName
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{borrower.fullName}</h2>
                <IdentityBadge status={borrower.identityVerificationStatus} />
              </div>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                Borrower ID: {borrower.id}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
            Synthetic KYC Record
          </span>
        </div>

        {/* Contact & Employment Grid */}
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Synthetic Contact Details
            </p>
            <div className="space-y-1.5 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                <span>{borrower.syntheticEmail}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                <span>{borrower.syntheticPhone}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                <span>{borrower.location}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Employment Information
            </p>
            <div className="space-y-1.5 text-xs text-slate-700">
              <div className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-medium text-slate-900">{borrower.employerName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                <span>
                  {borrower.jobTitle} ({borrower.employmentType.replace('_', ' ')})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                <span>{borrower.employmentTenureMonths} months tenure</span>
              </div>
            </div>
          </div>
        </div>

        {/* Financial Profile */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium text-slate-500">Monthly Income</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              {formatCurrency(borrower.monthlyIncome)}
            </p>
          </div>
          <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium text-slate-500">Existing Obligations</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              {formatCurrency(borrower.existingMonthlyObligations)}/mo
            </p>
          </div>
          <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium text-slate-500">Debt-to-Income (DTI)</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">{dtiPct}%</p>
          </div>
          <div className="rounded-md border border-slate-100 bg-slate-50/70 p-3">
            <p className="text-[11px] font-medium text-slate-500">Completed Loans</p>
            <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              {borrower.pastLoansCompleted} ({borrower.creditHistoryMonths}m history)
            </p>
          </div>
        </div>
      </div>

      {/* Uploaded Documents & Storage Identifiers */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Uploaded Verification Documents
            </h3>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {borrower.documents.length} files
          </span>
        </div>

        <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
          {borrower.documents.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <FileCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">{doc.title}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                    Storage ID: {doc.storageId}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-400">{formatDate(doc.uploadedAt)}</span>
                <Badge
                  variant={
                    doc.verificationStatus === 'VERIFIED'
                      ? 'green'
                      : doc.verificationStatus === 'PENDING'
                      ? 'amber'
                      : 'red'
                  }
                >
                  {doc.verificationStatus}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
