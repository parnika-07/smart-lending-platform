import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  FilePlus2,
  FileText,
  IndianRupee,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApplicationStatusBadge, IdentityStatusBadge, RiskCategoryBadge } from '../components/StatusBadges';
import { useAuth } from '../context/AuthContext';
import { loanService } from '../services/loanService';
import type { LoanApplicationDto } from '../types/borrower';
import { formatCurrency, formatDate } from '../utils/formatters';

export function DashboardPage() {
  const { user, verifyDemoIdentity } = useAuth();
  const [loans, setLoans] = useState<LoanApplicationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState(false);
  const [idFeedback, setIdFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loanService
      .getMyApplications()
      .then((items) => {
        if (active) setLoans(items);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load borrower loans.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalLoanAmount = loans.reduce((sum, l) => sum + Number(l.requestedAmount), 0);
  const latestLoan = loans[0] ?? null;

  const handleVerifyIdentity = async () => {
    setVerifyingId(true);
    setIdFeedback(null);
    try {
      const res = await verifyDemoIdentity(
        'DEMO_ZK_ATTESTATION',
        `SYNTH-DID-${user?.id ?? '001'}-${Date.now().toString().slice(-4)}`
      );
      setIdFeedback(res.disclaimer);
    } catch (err) {
      setIdFeedback(err instanceof Error ? err.message : 'Identity verification failed.');
    } finally {
      setVerifyingId(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Borrower Dashboard
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Loan applications and risk overview
          </p>
        </div>

        <Link
          to="/apply"
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          Apply for Loan
        </Link>
      </div>

      {/* Synthetic Digital Identity Verification Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="rounded-md bg-blue-50 p-2 text-blue-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-slate-900">Demo Digital Identity Status</p>
              <IdentityStatusBadge status={user?.identityVerificationStatus ?? 'UNVERIFIED'} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Synthetic identity verification
            </p>
            {idFeedback && <p className="mt-1 text-xs font-medium text-emerald-700">{idFeedback}</p>}
          </div>
        </div>

        {user?.identityVerificationStatus !== 'DEMO_VERIFIED' && (
          <button
            type="button"
            onClick={handleVerifyIdentity}
            disabled={verifyingId}
            className="rounded-md border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
          >
            {verifyingId ? 'Verifying...' : 'Complete Demo Verification'}
          </button>
        )}
      </div>

      {/* Summary KPIs: Total Loan, Status, Risk Category */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Loan Requested
            </p>
            <IndianRupee className="h-4 w-4 text-blue-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrency(totalLoanAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across {loans.length} application(s)</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Latest Loan Status
            </p>
            <FileText className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2.5">
            {latestLoan ? (
              <ApplicationStatusBadge status={latestLoan.applicationStatus} />
            ) : (
              <span className="text-sm font-medium text-slate-400">No applications yet</span>
            )}
          </div>
          <p className="mt-2 font-mono text-xs text-slate-500">
            {latestLoan ? latestLoan.applicationReference : 'Submit a loan request to begin'}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Latest AI Risk Category
            </p>
            <BrainCircuit className="h-4 w-4 text-blue-700" />
          </div>
          <div className="mt-2.5">
            <RiskCategoryBadge category={latestLoan?.aiRiskCategory ?? null} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {latestLoan?.aiRiskScore !== null && latestLoan?.aiRiskScore !== undefined
              ? `Risk Score: ${latestLoan.aiRiskScore}`
              : 'Awaiting ML service assessment'}
          </p>
        </div>
      </div>

      {/* My Applications Table */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">My Loan Applications</h2>
          <Link
            to="/loans"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
          >
            View detailed status
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">
            Loading your applications...
          </p>
        ) : error ? (
          <div className="flex items-center gap-2 px-5 py-6 text-xs text-red-700">
            <AlertCircle className="h-4 w-4" />
            <span>{error}</span>
          </div>
        ) : loans.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500">
            You have not submitted any loan applications yet.{' '}
            <Link to="/apply" className="font-semibold text-blue-700 hover:underline">
              Apply now
            </Link>
            .
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Application ID</th>
                  <th className="px-4 py-2.5">Purpose</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5">Tenure</th>
                  <th className="px-4 py-2.5">Risk Category</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Submitted</th>
                  <th className="px-4 py-2.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loans.map((loan) => (
                  <tr key={loan.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {loan.applicationReference}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{loan.loanPurpose}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(loan.requestedAmount)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{loan.tenureMonths} mos</td>
                    <td className="px-4 py-3">
                      <RiskCategoryBadge category={loan.aiRiskCategory} />
                    </td>
                    <td className="px-4 py-3">
                      <ApplicationStatusBadge status={loan.applicationStatus} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(loan.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/loans/${loan.applicationReference}`}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
