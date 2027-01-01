import { AlertCircle, Download, FileCheck2, FileText, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { loanService } from '../services/loanService';
import type { LoanAgreementDto, LoanApplicationDto } from '../types/borrower';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export function DocumentsPage() {
  const [loans, setLoans] = useState<LoanApplicationDto[]>([]);
  const [selectedRef, setSelectedRef] = useState('');
  const [agreement, setAgreement] = useState<LoanAgreementDto | null>(null);
  const [docType, setDocType] = useState('INCOME_VERIFICATION');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAgreement = async (ref: string) => {
    const res = await loanService.getLoanAgreement(ref);
    setAgreement(res);
  };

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
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedRef) return;
    let active = true;
    setError(null);
    loanService
      .getLoanAgreement(selectedRef)
      .then((res) => {
        if (active) setAgreement(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load agreement.');
      });
    return () => {
      active = false;
    };
  }, [selectedRef]);

  const handleDownloadAgreement = () => {
    if (!agreement) return;
    const text = [
      'VERILEND SMART LENDING AGREEMENT (SYNTHETIC / HACKATHON RECORD)',
      '==============================================================',
      `Application ID       : ${agreement.applicationReference}`,
      `Borrower Name        : ${agreement.borrowerName}`,
      `Borrower Email       : ${agreement.borrowerEmail}`,
      `Principal Amount     : ${formatCurrency(agreement.principalAmount)}`,
      `Tenure               : ${agreement.tenureMonths} months`,
      `Proposed APR         : ${agreement.proposedInterestRate}%`,
      `Loan Purpose         : ${agreement.loanPurpose}`,
      `Application Status   : ${agreement.applicationStatus}`,
      `Underwriting Decision: ${agreement.decision}`,
      `Decision Reason      : ${agreement.decisionReason}`,
      `Generated At (UTC)   : ${agreement.agreementGeneratedAt}`,
      '',
      'Pinned IPFS Documents:',
      ...(agreement.documents.length > 0
        ? agreement.documents.map(
            (d) => `- ${d.documentType} | ${d.originalFilename} | CID: ${d.ipfsCid}`
          )
        : ['- None uploaded yet']),
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${agreement.applicationReference}-agreement.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadToIpfs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRef || !uploadFile) return;
    setUploading(true);
    setError(null);
    setFeedback(null);
    try {
      const uploaded = await loanService.uploadDocument(selectedRef, docType, uploadFile);
      setFeedback(`Uploaded "${uploaded.originalFilename}" to IPFS. CID: ${uploaded.ipfsCid}`);
      setUploadFile(null);
      await loadAgreement(selectedRef);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Document upload failed (check that IPFS Kubo node is running).'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadIpfsDoc = async (docId: number, filename: string) => {
    setError(null);
    try {
      const blob = await loanService.downloadDocumentBlob(docId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to retrieve file from IPFS.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Loan Agreement &amp; IPFS Documents
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Loan agreement and IPFS CID records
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

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white py-14 text-center text-xs text-slate-500">
          Loading loan documents...
        </div>
      ) : !agreement ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          Submit a loan application first to view its agreement and IPFS documents.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Loan Agreement Viewer & Download */}
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-700" />
                <h2 className="text-sm font-semibold text-slate-900">Loan Agreement Summary</h2>
              </div>
              <button
                type="button"
                onClick={handleDownloadAgreement}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download Agreement
              </button>
            </div>

            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Application ID</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  {agreement.applicationReference}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Borrower</dt>
                <dd className="font-medium text-slate-900">{agreement.borrowerName}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Principal Amount</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(agreement.principalAmount)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Tenure &amp; APR</dt>
                <dd className="font-medium text-slate-900">
                  {agreement.tenureMonths} months @ {agreement.proposedInterestRate}%
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Decision</dt>
                <dd className="font-semibold text-slate-900">{agreement.decision}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Underwriting Notes</dt>
                <dd className="mt-1 rounded bg-slate-50 p-2.5 text-slate-700">
                  {agreement.decisionReason}
                </dd>
              </div>
            </dl>
          </div>

          {/* IPFS Upload & CIDs */}
          <div className="space-y-4">
            <form
              onSubmit={handleUploadToIpfs}
              className="rounded-lg border border-slate-200 bg-white p-5 text-xs shadow-2xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Upload className="h-4 w-4 text-blue-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Upload Synthetic Document to IPFS
                </h2>
              </div>

              <div className="mt-3 space-y-3">
                <div>
                  <label htmlFor="doc-type" className="block font-semibold text-slate-700">
                    Document Type
                  </label>
                  <select
                    id="doc-type"
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-slate-900"
                  >
                    <option value="INCOME_VERIFICATION">Income Verification (Synthetic)</option>
                    <option value="CASHFLOW_SUMMARY">Cashflow Summary (Synthetic)</option>
                    <option value="SIGNED_AGREEMENT">Signed Loan Agreement</option>
                  </select>
                </div>

                <div>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.txt,.json"
                    onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:rounded file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-800"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!uploadFile || uploading}
                  className="rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {uploading ? 'Pinning to IPFS...' : 'Upload & Pin to IPFS'}
                </button>
              </div>
            </form>

            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <FileCheck2 className="h-4 w-4 text-blue-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Stored Documents &amp; IPFS CIDs
                </h2>
              </div>

              {agreement.documents.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No IPFS documents uploaded for this loan yet.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 text-xs">
                  {agreement.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">{doc.originalFilename}</p>
                        <p className="truncate font-mono text-[11px] text-slate-500">
                          CID: {doc.ipfsCid}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {doc.documentType} · {formatDateTime(doc.uploadedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadIpfsDoc(doc.id, doc.originalFilename)}
                        className="shrink-0 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
