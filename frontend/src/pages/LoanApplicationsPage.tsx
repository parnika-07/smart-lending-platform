import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ApplicationStatusBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  RiskCategoryBadge,
} from '../components/common';
import { useLending } from '../hooks';
import type { ApplicationStatus, RiskCategory } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

type SortField = 'applicationDate' | 'requestedAmount' | 'aiRiskScore' | 'borrowerName' | 'id';
type SortOrder = 'asc' | 'desc';

export function LoanApplicationsPage() {
  const { applications, isLoading, error, reloadData } = useLending();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialStatus = (searchParams.get('status') as ApplicationStatus | 'ALL') || 'ALL';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'ALL'>(initialStatus);
  const [riskFilter, setRiskFilter] = useState<RiskCategory | 'ALL'>('ALL');
  const [sortField, setSortField] = useState<SortField>('applicationDate');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  const handleStatusChange = (value: ApplicationStatus | 'ALL') => {
    setStatusFilter(value);
    setCurrentPage(1);
    if (value === 'ALL') {
      searchParams.delete('status');
    } else {
      searchParams.set('status', value);
    }
    setSearchParams(searchParams, { replace: true });
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder(field === 'borrowerName' || field === 'id' ? 'asc' : 'desc');
    }
    setCurrentPage(1);
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return applications
      .filter((app) => {
        if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
        if (riskFilter !== 'ALL' && app.aiRiskCategory !== riskFilter) return false;
        if (q) {
          const matches =
            app.id.toLowerCase().includes(q) ||
            app.borrowerName.toLowerCase().includes(q) ||
            app.purpose.toLowerCase().includes(q);
          if (!matches) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        switch (sortField) {
          case 'requestedAmount':
            cmp = a.requestedAmount - b.requestedAmount;
            break;
          case 'aiRiskScore':
            cmp = (a.aiRiskScore ?? -1) - (b.aiRiskScore ?? -1);
            break;
          case 'borrowerName':
            cmp = a.borrowerName.localeCompare(b.borrowerName);
            break;
          case 'id':
            cmp = a.id.localeCompare(b.id);
            break;
          case 'applicationDate':
          default:
            cmp =
              new Date(a.applicationDate).getTime() - new Date(b.applicationDate).getTime();
            break;
        }
        return sortOrder === 'asc' ? cmp : -cmp;
      });
  }, [applications, searchQuery, statusFilter, riskFilter, sortField, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedApps = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  if (isLoading) return <LoadingState label="Loading loan applications..." />;
  if (error) return <ErrorState message={error} onRetry={reloadData} />;

  const resetFilters = () => {
    setSearchQuery('');
    handleStatusChange('ALL');
    setRiskFilter('ALL');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Loan Applications
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Review applications and underwriting details
          </p>
        </div>
        <span className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 tabular-nums">
          Showing {filteredAndSorted.length} of {applications.length} applications
        </span>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by Borrower Name or Application ID..."
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => handleStatusChange(e.target.value as ApplicationStatus | 'ALL')}
            aria-label="Filter by application status"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending Review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={riskFilter}
            onChange={(e) => {
              setRiskFilter(e.target.value as RiskCategory | 'ALL');
              setCurrentPage(1);
            }}
            aria-label="Filter by AI risk category"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="LOW">Low Risk</option>
            <option value="MEDIUM">Medium Risk</option>
            <option value="HIGH">High Risk</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            aria-label="Rows per page"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value={6}>6 per page</option>
            <option value={10}>10 per page</option>
            <option value={20}>20 per page</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {filteredAndSorted.length === 0 ? (
        <EmptyState
          title="No matching loan applications"
          description="Try clearing your search query or adjusting the status and risk filters."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset All Filters
            </button>
          }
        />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('id')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Application ID
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('borrowerName')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Borrower Name
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('requestedAmount')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Requested Amount
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Tenure</th>
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('applicationDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      Application Date
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">AI Risk Category</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('aiRiskScore')}
                      className="inline-flex items-center gap-1 hover:text-slate-800"
                    >
                      AI Risk Score
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedApps.map((app) => (
                  <tr key={app.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {app.id}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{app.borrowerName}</p>
                      <p className="text-[11px] text-slate-400">{app.purpose}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(app.requestedAmount)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 tabular-nums">
                      {app.tenureMonths} mos
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(app.applicationDate)}
                    </td>
                    <td className="px-4 py-3">
                      <RiskCategoryBadge category={app.aiRiskCategory} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                      {app.aiRiskScore !== null ? app.aiRiskScore : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <ApplicationStatusBadge status={app.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/applications/${app.id}`}
                        className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50/60 px-2.5 py-1 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Page {safePage} of {totalPages} · Showing {(safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filteredAndSorted.length)} of{' '}
              {filteredAndSorted.length}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`rounded-md px-2.5 py-1 font-medium tabular-nums ${
                    page === safePage
                      ? 'bg-blue-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
