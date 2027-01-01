import { AlertCircle, CheckCircle2, FilePlus2, Upload } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loanService } from '../services/loanService';

export function ApplyLoanPage() {
  const navigate = useNavigate();

  const [monthlyIncome, setMonthlyIncome] = useState('8500');
  const [requestedAmount, setRequestedAmount] = useState('25000');
  const [tenureMonths, setTenureMonths] = useState('24');
  const [proposedInterestRate, setProposedInterestRate] = useState('9.5');
  const [pastLoansCompleted, setPastLoansCompleted] = useState('2');
  const [loanPurpose, setLoanPurpose] = useState('Business Working Capital');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessInfo(null);

    const amount = Number(requestedAmount);
    const tenure = Number(tenureMonths);
    const income = Number(monthlyIncome);
    const historyCount = Number(pastLoansCompleted);

    if (!Number.isFinite(amount) || amount < 500) {
      setError('Requested loan amount must be at least ₹500.');
      return;
    }
    if (!Number.isFinite(tenure) || tenure < 3 || tenure > 120) {
      setError('Loan tenure must be between 3 and 120 months.');
      return;
    }
    if (!Number.isFinite(income) || income <= 0) {
      setError('Please enter a valid positive monthly income.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await loanService.applyForLoan({
        requestedAmount: amount,
        tenureMonths: tenure,
        proposedInterestRate: Number(proposedInterestRate) || 9.5,
        loanPurpose: loanPurpose.trim(),
        monthlyIncome: income,
        pastLoansCompleted: Number.isFinite(historyCount) ? Math.max(0, historyCount) : 0,
      });

      if (selectedFile) {
        try {
          const uploaded = await loanService.uploadDocument(
            created.applicationReference,
            'INCOME_VERIFICATION',
            selectedFile
          );
          setSuccessInfo(
            `Application ${created.applicationReference} submitted and document pinned to IPFS (CID: ${uploaded.ipfsCid}).`
          );
        } catch (docErr) {
          setError(
            `Application ${created.applicationReference} was created, but the uploaded file was blocked by security validation: ${
              docErr instanceof Error ? docErr.message : 'Invalid file or IPFS unavailable'
            }`
          );
          setSubmitting(false);
          return;
        }
      } else {
        setSuccessInfo(`Application ${created.applicationReference} submitted successfully.`);
      }

      setTimeout(() => {
        navigate(`/loans/${created.applicationReference}`);
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit loan application.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Apply for a Smart Loan
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Enter loan terms and income details
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 text-xs shadow-2xs"
      >
        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successInfo && (
          <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{successInfo}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="apply-income" className="block font-semibold text-slate-700">
              Monthly Income (INR) <span className="text-red-600">*</span>
            </label>
            <input
              id="apply-income"
              type="number"
              min="1"
              step="0.01"
              required
              value={monthlyIncome}
              onChange={(e) => setMonthlyIncome(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="apply-amount" className="block font-semibold text-slate-700">
              Requested Loan Amount (INR) <span className="text-red-600">*</span>
            </label>
            <input
              id="apply-amount"
              type="number"
              min="500"
              step="0.01"
              required
              value={requestedAmount}
              onChange={(e) => setRequestedAmount(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="apply-tenure" className="block font-semibold text-slate-700">
              Loan Tenure (Months) <span className="text-red-600">*</span>
            </label>
            <input
              id="apply-tenure"
              type="number"
              min="3"
              max="120"
              required
              value={tenureMonths}
              onChange={(e) => setTenureMonths(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="apply-history" className="block font-semibold text-slate-700">
              Repayment History (Prior Completed Loans)
            </label>
            <input
              id="apply-history"
              type="number"
              min="0"
              max="50"
              value={pastLoansCompleted}
              onChange={(e) => setPastLoansCompleted(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="apply-purpose" className="block font-semibold text-slate-700">
              Loan Purpose <span className="text-red-600">*</span>
            </label>
            <input
              id="apply-purpose"
              type="text"
              required
              value={loanPurpose}
              onChange={(e) => setLoanPurpose(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="apply-rate" className="block font-semibold text-slate-700">
              Proposed APR (%)
            </label>
            <input
              id="apply-rate"
              type="number"
              step="0.1"
              min="1"
              max="40"
              value={proposedInterestRate}
              onChange={(e) => setProposedInterestRate(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/70 p-4">
          <label htmlFor="apply-doc" className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
            <Upload className="h-4 w-4 text-blue-700" />
            Optional Supporting Synthetic Document (PDF, PNG, JPEG, TXT, JSON)
          </label>
          <p className="mt-1 text-[11px] text-slate-500">
            PDF, PNG, JPEG, TXT, or JSON (synthetic data only)
          </p>
          <input
            id="apply-doc"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.txt,.json"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-800 hover:file:bg-blue-100"
          />
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <FilePlus2 className="h-4 w-4" />
            {submitting ? 'Submitting Application...' : 'Submit Loan Application'}
          </button>
        </div>
      </form>
    </div>
  );
}
