import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { sellerApi } from '../../../services/sellerApi';
import type {
  AdminSellerApplicationItem,
  AdminSellerApplicationsListResponse,
  SellerApplicationStatus,
} from '../../../types/seller';

export function AdminSellerApplicationsPage() {
  const { accessToken } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SellerApplicationStatus | ''>('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminSellerApplicationsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [selected, setSelected] = useState<AdminSellerApplicationItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectFormOpen, setRejectFormOpen] = useState(false);
  const [deciding, setDeciding] = useState(false);

  const fetchApplications = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await sellerApi.listApplicationsForAdmin(accessToken, {
        search: appliedSearch,
        status: statusFilter,
        page,
        limit: 15,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load seller applications.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, appliedSearch, statusFilter, page]);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);

  const handleOpenDetails = async (applicationId: string) => {
    if (!accessToken) return;
    setDetailLoading(true);
    setRejectFormOpen(false);
    setRejectionReason('');
    setError(null);
    try {
      const detail = await sellerApi.getApplicationForAdmin(accessToken, applicationId);
      setSelected(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load application details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!accessToken || !selected) return;
    setDeciding(true);
    setError(null);
    setActionMessage(null);
    try {
      await sellerApi.approveApplication(accessToken, selected.id);
      setActionMessage(`Approved "${selected.storeName}" and activated Independent Seller access.`);
      setSelected(null);
      await fetchApplications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to approve application.');
    } finally {
      setDeciding(false);
    }
  };

  const handleReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selected) return;
    if (rejectionReason.trim().length < 5) {
      setError('Please enter a rejection reason (at least 5 characters).');
      return;
    }

    setDeciding(true);
    setError(null);
    setActionMessage(null);
    try {
      await sellerApi.rejectApplication(accessToken, selected.id, rejectionReason.trim());
      setActionMessage(`Rejected "${selected.storeName}" and recorded the decision.`);
      setSelected(null);
      setRejectFormOpen(false);
      setRejectionReason('');
      await fetchApplications();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reject application.');
    } finally {
      setDeciding(false);
    }
  };

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Seller Applications</h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Review Independent Seller onboarding requests, approve stores, or record rejection feedback.
        </p>
      </div>

      <div className="border-b border-[var(--border-subtle)] px-5 py-3.5 sm:px-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedSearch(searchInput);
          }}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search store name, applicant, email, or phone..."
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] py-1.5 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by application status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as SellerApplicationStatus | '');
              setPage(1);
            }}
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <button
            type="submit"
            className="rounded bg-[var(--brand-burgundy)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--brand-magenta)]"
          >
            Search
          </button>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="m-5 rounded border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400"
        >
          {error}
        </div>
      )}

      {actionMessage && (
        <div
          role="status"
          className="m-5 rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-500"
        >
          {actionMessage}
        </div>
      )}

      {loading ? (
        <div className="space-y-2 p-5 sm:p-6">
          <div className="h-12 animate-pulse rounded bg-[var(--bg-page)]" />
          <div className="h-12 animate-pulse rounded bg-[var(--bg-page)]" />
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="p-10 text-center">
          <ClipboardCheck className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            No seller applications found
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Applications submitted by customers will appear here for review.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)]/60 text-[11px] font-medium text-[var(--text-muted)] uppercase">
                  <th className="px-5 py-2.5 sm:px-6">Store &amp; Applicant</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Submitted</th>
                  <th className="px-5 py-2.5 text-right sm:px-6">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-page)]/50">
                    <td className="px-5 py-3 sm:px-6">
                      <p className="font-medium text-[var(--text-primary)]">{item.storeName}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {item.applicantFullName} · {item.contactEmail}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-[11px] text-[var(--text-secondary)]">
                      {item.businessCategory}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded px-2 py-0.5 text-[10px] font-medium ${
                          item.status === 'APPROVED'
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : item.status === 'REJECTED'
                              ? 'bg-red-500/10 text-red-400'
                              : 'bg-amber-500/10 text-amber-500'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[11px] text-[var(--text-muted)]">
                      {new Date(item.submittedAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-right sm:px-6">
                      <button
                        type="button"
                        disabled={detailLoading}
                        onClick={() => handleOpenDetails(item.id)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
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

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3 text-xs text-[var(--text-muted)] sm:px-6">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
              total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={data.pagination.page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Seller application review"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[var(--brand-magenta)] uppercase">
                  Application Review
                </p>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  {selected.storeName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close application review"
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 sm:grid-cols-2">
                <div>
                  <span className="text-[var(--text-muted)]">Applicant:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {selected.applicantFullName}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Business Name:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {selected.businessName || 'Individual'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Category:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {selected.businessCategory}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Location:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {selected.district}, {selected.city}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Contact Email:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {selected.contactEmail}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Contact Phone:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {selected.contactPhone}
                  </span>
                </div>
                {selected.nationalIdOrTin && (
                  <div className="sm:col-span-2">
                    <span className="text-[var(--text-muted)]">ID / TIN:</span>{' '}
                    <span className="font-medium text-[var(--text-primary)]">
                      {selected.nationalIdOrTin}
                    </span>
                  </div>
                )}
              </div>

              <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <p className="font-semibold text-[var(--text-primary)]">Store Description</p>
                <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                  {selected.storeDescription}
                </p>
                {selected.notes && (
                  <p className="mt-3 border-t border-[var(--border-subtle)] pt-2 text-[var(--text-muted)]">
                    Applicant note: {selected.notes}
                  </p>
                )}
              </div>

              {selected.status !== 'PENDING' && (
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] p-4">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Decision: {selected.status}
                  </p>
                  {selected.reviewedAt && (
                    <p className="mt-1 text-[var(--text-muted)]">
                      Reviewed on {new Date(selected.reviewedAt).toLocaleString()}
                      {selected.reviewedBy?.email ? ` by ${selected.reviewedBy.email}` : ''}
                    </p>
                  )}
                  {selected.rejectionReason && (
                    <p className="mt-2 text-red-400">Reason: {selected.rejectionReason}</p>
                  )}
                </div>
              )}

              {selected.status === 'PENDING' && (
                <div className="border-t border-[var(--border-subtle)] pt-4">
                  {!rejectFormOpen ? (
                    <div className="flex flex-wrap justify-end gap-2.5">
                      <button
                        type="button"
                        disabled={deciding}
                        onClick={() => setRejectFormOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded border border-red-500/40 px-3.5 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-60"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={deciding}
                        onClick={handleApprove}
                        className="inline-flex items-center gap-1.5 rounded bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {deciding ? 'Approving...' : 'Approve Seller'}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleReject} className="space-y-3">
                      <label className="block text-xs font-medium text-[var(--text-primary)]">
                        Rejection Reason *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Explain clearly what needs to be updated before resubmission..."
                        className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRejectFormOpen(false)}
                          className="rounded border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={deciding}
                          className="rounded bg-red-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {deciding ? 'Rejecting...' : 'Confirm Rejection'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
