import { ChevronLeft, ChevronRight, Eye, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { adminApi } from '../../../services/adminApi';
import { ApiError } from '../../../services/api';
import type { AdminPaginatedUsers } from '../../../types/admin';
import type { AccountStatus } from '../../../types/auth';
import { UserDetailModal } from './UserDetailModal';

interface AdminUsersDirectoryProps {
  mode: 'customers' | 'sellers';
  title: string;
  subtitle: string;
  emptyTitle: string;
  emptyDescription: string;
}

export function AdminUsersDirectory({
  mode,
  title,
  subtitle,
  emptyTitle,
  emptyDescription,
}: AdminUsersDirectoryProps) {
  const { accessToken } = useAuth();
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') ?? '';
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);

  useEffect(() => {
    const param = searchParams.get('search') ?? '';
    setSearchInput(param);
    setAppliedSearch(param);
    setPage(1);
  }, [searchParams]);
  const [statusFilter, setStatusFilter] = useState<AccountStatus | ''>('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminPaginatedUsers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const fetcher = mode === 'customers' ? adminApi.listCustomers : adminApi.listSellers;
      const result = await fetcher(accessToken, {
        search: appliedSearch,
        status: statusFilter,
        page,
        limit: 15,
      });
      setData(result);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load accounts.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, mode, appliedSearch, statusFilter, page]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput);
  };

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>
      </div>

      <div className="border-b border-[var(--border-subtle)] px-5 py-3.5 sm:px-6">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email, or phone..."
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] py-1.5 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AccountStatus | '');
              setPage(1);
            }}
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DEACTIVATED">Deactivated</option>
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

      {loading ? (
        <div className="space-y-2 p-5 sm:p-6">
          <div className="h-12 animate-pulse rounded bg-[var(--bg-page)]" />
          <div className="h-12 animate-pulse rounded bg-[var(--bg-page)]" />
          <div className="h-12 animate-pulse rounded bg-[var(--bg-page)]" />
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="p-10 text-center">
          <Users className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
          <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">{emptyTitle}</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{emptyDescription}</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)]/60 text-[11px] font-medium text-[var(--text-muted)] uppercase">
                  <th className="px-5 py-2.5 sm:px-6">Account</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Verification</th>
                  <th className="px-3 py-2.5">Joined</th>
                  <th className="px-5 py-2.5 text-right sm:px-6">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.items.map((item) => {
                  const fullName =
                    item.firstName || item.lastName
                      ? `${item.firstName ?? ''} ${item.lastName ?? ''}`.trim()
                      : 'Unnamed User';
                  return (
                    <tr key={item.id} className="hover:bg-[var(--bg-page)]/50">
                      <td className="px-5 py-3 sm:px-6">
                        <p className="font-medium text-[var(--text-primary)]">{fullName}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.email ?? item.phone ?? item.id}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-[10px] font-medium ${
                            item.accountStatus === 'ACTIVE'
                              ? 'bg-emerald-500/10 text-emerald-500'
                              : 'bg-amber-500/10 text-amber-500'
                          }`}
                        >
                          {item.accountStatus}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[11px] text-[var(--text-secondary)]">
                        {item.emailVerifiedAt
                          ? 'Email Verified'
                          : item.phoneVerifiedAt
                            ? 'Phone Verified'
                            : 'Unverified'}
                      </td>
                      <td className="px-3 py-3 text-[11px] text-[var(--text-muted)]">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3 text-right sm:px-6">
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(item.id)}
                          className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
                        >
                          <Eye className="h-3 w-3" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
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

      <UserDetailModal userId={selectedUserId} onClose={() => setSelectedUserId(null)} />
    </div>
  );
}
