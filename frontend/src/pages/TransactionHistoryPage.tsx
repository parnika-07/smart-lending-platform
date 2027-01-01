import { AlertTriangle, ArrowUpDown, Eye, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ModalDialog,
  TransactionStatusBadge,
  TransactionTypeBadge,
} from '../components/common';
import { useLending } from '../hooks';
import type { Transaction, TransactionStatus, TransactionType } from '../types';
import { formatCurrency, formatDateTime, truncateHash } from '../utils/formatters';

type TxSortField = 'timestamp' | 'amount' | 'type' | 'status';

export function TransactionHistoryPage() {
  const { transactions, isLoading, error, reloadData } = useLending();
  const [searchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<TransactionStatus | 'ALL'>('ALL');
  const [sortField, setSortField] = useState<TxSortField>('timestamp');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const toggleSort = (field: TxSortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (typeFilter !== 'ALL' && tx.type !== typeFilter) return false;
        if (statusFilter !== 'ALL' && tx.status !== statusFilter) return false;
        if (q) {
          return (
            tx.id.toLowerCase().includes(q) ||
            tx.applicationId.toLowerCase().includes(q) ||
            tx.borrowerName.toLowerCase().includes(q) ||
            tx.transactionHash.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        switch (sortField) {
          case 'amount':
            cmp = (a.amount ?? 0) - (b.amount ?? 0);
            break;
          case 'type':
            cmp = a.type.localeCompare(b.type);
            break;
          case 'status':
            cmp = a.status.localeCompare(b.status);
            break;
          case 'timestamp':
          default:
            cmp = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
            break;
        }
        return sortOrder === 'asc' ? cmp : -cmp;
      });
  }, [transactions, query, typeFilter, statusFilter, sortField, sortOrder]);

  if (isLoading) return <LoadingState label="Loading transaction ledger..." />;
  if (error) return <ErrorState message={error} onRetry={reloadData} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Transaction History &amp; Audit Ledger
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Loan approvals, rejections, disbursements, and repayments
          </p>
        </div>
        <span className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 tabular-nums">
          {filtered.length} transactions
        </span>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search TX ID, App ID, Borrower, or Transaction Hash..."
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as TransactionType | 'ALL')}
            aria-label="Filter by transaction type"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Transaction Types</option>
            <option value="LOAN_APPROVAL">Loan Approval</option>
            <option value="LOAN_REJECTION">Loan Rejection</option>
            <option value="DISBURSEMENT">Disbursement</option>
            <option value="REPAYMENT">Repayment</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TransactionStatus | 'ALL')}
            aria-label="Filter by transaction status"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUCCESS">Success</option>
            <option value="FAILED">Failed</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matching transactions"
          description="Adjust your search term or transaction filters to view records."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setTypeFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Application ID</th>
                  <th className="px-4 py-3">Borrower</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('type')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Type
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Amount
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Tx Hash (Demo)</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('timestamp')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Timestamp
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('status')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Status
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className={`transition-colors hover:bg-slate-50/80 ${
                      tx.status === 'FAILED' ? 'bg-red-50/25' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">{tx.id}</td>
                    <td className="px-4 py-3 font-mono">
                      <Link
                        to={`/applications/${tx.applicationId}`}
                        className="font-medium text-blue-700 hover:underline"
                      >
                        {tx.applicationId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{tx.borrowerName}</td>
                    <td className="px-4 py-3">
                      <TransactionTypeBadge type={tx.type} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {tx.amount !== null ? formatCurrency(tx.amount) : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {truncateHash(tx.transactionHash)}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDateTime(tx.timestamp)}</td>
                    <td className="px-4 py-3">
                      <TransactionStatusBadge status={tx.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(tx)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3 w-3" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transaction Detail Modal */}
      <ModalDialog
        open={selectedTx !== null}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Transaction ${selectedTx.id}` : 'Transaction Detail'}
        subtitle="Audit metadata & smart-contract placeholder reference"
      >
        {selectedTx && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <TransactionTypeBadge type={selectedTx.type} />
              <TransactionStatusBadge status={selectedTx.status} />
            </div>

            {selectedTx.status === 'FAILED' && selectedTx.failureReason && (
              <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <p className="font-semibold">Failure Diagnostics</p>
                  <p className="mt-0.5">{selectedTx.failureReason}</p>
                </div>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 p-3.5">
              <div>
                <dt className="text-slate-500">Application ID</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-900">
                  {selectedTx.applicationId}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Borrower</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedTx.borrowerName}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Amount</dt>
                <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {selectedTx.amount !== null ? formatCurrency(selectedTx.amount) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Timestamp</dt>
                <dd className="mt-0.5 text-slate-900">{formatDateTime(selectedTx.timestamp)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Initiated By</dt>
                <dd className="mt-0.5 font-medium text-slate-900">{selectedTx.initiatedBy}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">
                  Transaction Hash {selectedTx.isDemoRecord ? '(Demo Placeholder)' : ''}
                </dt>
                <dd className="mt-0.5 break-all rounded bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-800">
                  {selectedTx.transactionHash}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Notes</dt>
                <dd className="mt-0.5 text-slate-700">{selectedTx.notes}</dd>
              </div>
            </dl>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <Link
                to={`/applications/${selectedTx.applicationId}`}
                onClick={() => setSelectedTx(null)}
                className="rounded-md border border-blue-200 bg-blue-50 px-3.5 py-1.5 font-semibold text-blue-800 hover:bg-blue-100"
              >
                View Application
              </Link>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
