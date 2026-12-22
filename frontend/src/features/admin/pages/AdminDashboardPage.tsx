import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Settings,
  ShoppingBag,
  Store,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { adminApi } from '../../../services/adminApi';
import { ApiError } from '../../../services/api';
import { sellerApi } from '../../../services/sellerApi';
import type { AdminDashboardSummary } from '../../../types/admin';
import type { AdminSellerApplicationItem } from '../../../types/seller';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'TR';
}

export function AdminDashboardPage() {
  const { accessToken, user } = useAuth();
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [pendingApps, setPendingApps] = useState<AdminSellerApplicationItem[]>([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedApp, setSelectedApp] = useState<AdminSellerApplicationItem | null>(null);
  const [rejectFormOpen, setRejectFormOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [deciding, setDeciding] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!accessToken) return;
    try {
      const [dashData, appsData] = await Promise.all([
        adminApi.getDashboard(accessToken),
        sellerApi.listApplicationsForAdmin(accessToken, { status: 'PENDING', page: 1, limit: 5 }),
      ]);
      setSummary(dashData);
      setPendingApps(appsData.items);
      setPendingTotal(appsData.pagination.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const recentActivity = useMemo(() => {
    if (!summary) return [];
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      timestamp: string;
      tone: 'burgundy' | 'emerald';
    }> = [];

    for (const app of pendingApps) {
      items.push({
        id: `app-${app.id}`,
        title: 'New seller application submitted',
        subtitle: `${app.applicantFullName} · ${app.storeName}`,
        timestamp: app.submittedAt,
        tone: 'burgundy',
      });
    }

    for (const u of summary.recentUsers) {
      const name =
        u.firstName || u.lastName
          ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim()
          : u.email ?? u.phone ?? 'New user';
      items.push({
        id: `user-${u.id}`,
        title: u.emailVerifiedAt ? 'Customer account verified' : 'New account registered',
        subtitle: `${name} · ${u.role}`,
        timestamp: u.createdAt,
        tone: u.emailVerifiedAt ? 'emerald' : 'burgundy',
      });
    }

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 4);
  }, [summary, pendingApps]);

  const handleOpenReview = async (applicationId: string) => {
    if (!accessToken) return;
    setError(null);
    setRejectFormOpen(false);
    setRejectionReason('');
    try {
      const detail = await sellerApi.getApplicationForAdmin(accessToken, applicationId);
      setSelectedApp(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load application details.');
    }
  };

  const handleApprove = async () => {
    if (!accessToken || !selectedApp) return;
    setDeciding(true);
    setError(null);
    setActionMessage(null);
    try {
      await sellerApi.approveApplication(accessToken, selectedApp.id);
      setActionMessage(`Approved "${selectedApp.storeName}" and activated Independent Seller.`);
      setSelectedApp(null);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to approve application.');
    } finally {
      setDeciding(false);
    }
  };

  const handleReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selectedApp) return;
    if (rejectionReason.trim().length < 5) {
      setError('Please enter a rejection reason (at least 5 characters).');
      return;
    }
    setDeciding(true);
    setError(null);
    setActionMessage(null);
    try {
      await sellerApi.rejectApplication(accessToken, selectedApp.id, rejectionReason.trim());
      setActionMessage(`Rejected "${selectedApp.storeName}" and recorded the decision.`);
      setSelectedApp(null);
      setRejectFormOpen(false);
      setRejectionReason('');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reject application.');
    } finally {
      setDeciding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-16 animate-pulse rounded-md bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-24 animate-pulse rounded-md bg-white" />
          <div className="h-24 animate-pulse rounded-md bg-white" />
          <div className="h-24 animate-pulse rounded-md bg-white" />
          <div className="h-24 animate-pulse rounded-md bg-white" />
        </div>
        <div className="h-64 animate-pulse rounded-md bg-white" />
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div
        role="alert"
        className="rounded-md border border-red-300 bg-red-50 p-4 text-xs text-red-700"
      >
        {error}
      </div>
    );
  }

  if (!summary) return null;

  const adminName =
    user?.firstName || user?.lastName
      ? `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()
      : 'Platform Admin';

  return (
    <div className="space-y-5">
      {/* Main Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#b52e65] uppercase">
            Admin Dashboard
          </p>
          <h1 className="mt-0.5 text-xl font-bold text-[#2a0c1a] sm:text-2xl">
            Welcome back, {adminName}
          </h1>
          <p className="mt-0.5 text-xs text-[#66344b]">
            Here&apos;s what&apos;s happening on TRENDY today.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded border border-[#e5dce0] bg-white px-3 py-1.5 text-xs font-medium text-[#49152d]">
          <Calendar className="h-3.5 w-3.5 text-[#8c6275]" />
          Last 30 days
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {actionMessage && (
        <div
          role="status"
          className="rounded border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700"
        >
          {actionMessage}
        </div>
      )}

      {/* 4-Column Statistics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#8a1c4a] text-white">
            <Users className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#66344b]">Total Customers</p>
            <p className="mt-0.5 text-xl font-bold text-[#2a0c1a]">{summary.users.customers}</p>
            <p className="text-[11px] text-emerald-700">
              +{summary.users.newLast30Days} in last 30 days
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#8a1c4a] text-white">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#66344b]">Approved Sellers</p>
            <p className="mt-0.5 text-xl font-bold text-[#2a0c1a]">
              {summary.users.independentSellers}
            </p>
            <p className="text-[11px] text-[#8c6275]">{pendingTotal} pending review</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#49152d]/10 text-[#49152d]">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#66344b]">Total Orders</p>
            <p className="mt-0.5 text-xl font-bold text-[#2a0c1a]">—</p>
            <p className="text-[11px] text-[#8c6275]">Upcoming module</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#49152d]/10 text-[#49152d]">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#66344b]">Total Revenue</p>
            <p className="mt-0.5 text-xl font-bold text-[#2a0c1a]">—</p>
            <p className="text-[11px] text-[#8c6275]">Upcoming module</p>
          </div>
        </div>
      </div>

      {/* Main Section: Pending Seller Applications + Recent Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
        {/* Pending Seller Applications */}
        <div className="rounded-md border border-[#e8dde2] bg-white">
          <div className="flex items-center justify-between border-b border-[#f0e6ea] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#2a0c1a]">Pending Seller Applications</h2>
            <Link
              to="/admin/seller-applications"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#b52e65] hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingApps.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-[#8c6275]">
              No pending seller applications awaiting review.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#f0e6ea] bg-[#faf7f8] text-[11px] font-semibold text-[#66344b]">
                    <th className="px-5 py-2.5">Applicant</th>
                    <th className="px-3 py-2.5">Store Name</th>
                    <th className="px-3 py-2.5">Submitted On</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0e6ea]">
                  {pendingApps.map((app) => (
                    <tr key={app.id} className="hover:bg-[#faf7f8]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#7c1d45] text-[10px] font-semibold text-white">
                            {getInitials(app.applicantFullName)}
                          </span>
                          <span className="font-medium text-[#2a0c1a]">
                            {app.applicantFullName}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[#49152d]">{app.storeName}</td>
                      <td className="px-3 py-3 text-[#66344b]">
                        {new Date(app.submittedAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenReview(app.id)}
                            className="rounded bg-[#7c1d45] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#b52e65]"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenReview(app.id)}
                            className="rounded border border-[#e2d4db] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2a0c1a] hover:border-[#b52e65]"
                          >
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="rounded-md border border-[#e8dde2] bg-white">
          <div className="flex items-center justify-between border-b border-[#f0e6ea] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#2a0c1a]">Recent Activity</h2>
            <Link
              to="/admin/customers"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#b52e65] hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-[#8c6275]">
              No recent platform activity recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-[#f0e6ea] px-5 py-2">
              {recentActivity.map((item) => (
                <li key={item.id} className="flex items-start gap-3 py-3">
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.tone === 'emerald' ? 'bg-emerald-600' : 'bg-[#b52e65]'
                    }`}
                  />
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#e8dde2] bg-[#faf7f8] text-[#7c1d45]">
                    {item.tone === 'emerald' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#2a0c1a]">{item.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#8c6275]">
                      {item.subtitle} · {new Date(item.timestamp).toLocaleDateString()}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Lower Section: Quick Actions + Platform Overview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Quick Actions */}
        <div className="rounded-md border border-[#e8dde2] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#2a0c1a]">Quick Actions</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link
              to="/admin/seller-applications"
              className="flex flex-col items-center justify-center rounded border border-[#ece3e7] bg-[#faf7f8] px-3 py-4 text-center transition-colors hover:border-[#b52e65]"
            >
              <ClipboardCheck className="h-5 w-5 text-[#8a1c4a]" />
              <span className="mt-2 text-xs font-medium text-[#2a0c1a]">Review Sellers</span>
            </Link>

            <Link
              to="/admin/customers"
              className="flex flex-col items-center justify-center rounded border border-[#ece3e7] bg-[#faf7f8] px-3 py-4 text-center transition-colors hover:border-[#b52e65]"
            >
              <Users className="h-5 w-5 text-[#8a1c4a]" />
              <span className="mt-2 text-xs font-medium text-[#2a0c1a]">Manage Customers</span>
            </Link>

            <Link
              to="/admin/sellers"
              className="flex flex-col items-center justify-center rounded border border-[#ece3e7] bg-[#faf7f8] px-3 py-4 text-center transition-colors hover:border-[#b52e65]"
            >
              <UserCheck className="h-5 w-5 text-[#8a1c4a]" />
              <span className="mt-2 text-xs font-medium text-[#2a0c1a]">Seller Directory</span>
            </Link>

            <div
              aria-disabled="true"
              className="flex flex-col items-center justify-center rounded border border-dashed border-[#e5dce0] bg-[#faf7f8]/60 px-3 py-4 text-center opacity-70"
            >
              <Settings className="h-5 w-5 text-[#8c6275]" />
              <span className="mt-2 text-xs font-medium text-[#66344b]">Settings (Soon)</span>
            </div>
          </div>
        </div>

        {/* Platform Overview */}
        <div className="rounded-md border border-[#e8dde2] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#2a0c1a]">
              <BarChart3 className="h-4 w-4 text-[#8a1c4a]" />
              Platform Overview
            </h2>
            <Link
              to="/admin/customers"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#b52e65] hover:underline"
            >
              View Details <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#66344b]">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" /> Active Accounts
                </span>
                <span className="font-semibold text-[#2a0c1a]">{summary.users.active}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#66344b]">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" /> Verified Emails
                </span>
                <span className="font-semibold text-[#2a0c1a]">
                  {summary.users.verifiedEmails}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#66344b]">
                  <span className="h-2 w-2 rounded-full bg-amber-500" /> Pending Applications
                </span>
                <span className="font-semibold text-[#2a0c1a]">{pendingTotal}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#66344b]">
                  <span className="h-2 w-2 rounded-full bg-[#8a1c4a]" /> Active Sessions
                </span>
                <span className="font-semibold text-[#2a0c1a]">
                  {summary.activity.activeSessions}
                </span>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded border border-[#ece3e7] bg-[#faf7f8] p-3.5 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#8c6275]">Saved Addresses</span>
                  <span className="font-semibold text-[#2a0c1a]">
                    {summary.activity.savedAddresses}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8c6275]">Wishlists</span>
                  <span className="font-semibold text-[#2a0c1a]">{summary.activity.wishlists}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8c6275]">Media Files</span>
                  <span className="font-semibold text-[#2a0c1a]">
                    {summary.activity.uploadedMedia}
                  </span>
                </div>
              </div>
              <p className="mt-3 border-t border-[#e8dde2] pt-2 text-[11px] text-[#8c6275]">
                Order &amp; revenue charts will populate when Order Management is enabled.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Application Review Modal */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Seller application review"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-md border border-[#e5dce0] bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-[#f0e6ea] pb-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#b52e65] uppercase">
                  Application Review
                </p>
                <h2 className="text-base font-semibold text-[#2a0c1a]">{selectedApp.storeName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close application review"
                className="rounded p-1 text-[#8c6275] hover:bg-[#f8f6f7] hover:text-[#2a0c1a]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-2.5 rounded border border-[#ece3e7] bg-[#faf7f8] p-3.5 sm:grid-cols-2">
                <div>
                  <span className="text-[#8c6275]">Applicant:</span>{' '}
                  <span className="font-medium text-[#2a0c1a]">
                    {selectedApp.applicantFullName}
                  </span>
                </div>
                <div>
                  <span className="text-[#8c6275]">Category:</span>{' '}
                  <span className="font-medium text-[#2a0c1a]">{selectedApp.businessCategory}</span>
                </div>
                <div>
                  <span className="text-[#8c6275]">Email:</span>{' '}
                  <span className="font-medium text-[#2a0c1a]">{selectedApp.contactEmail}</span>
                </div>
                <div>
                  <span className="text-[#8c6275]">Phone:</span>{' '}
                  <span className="font-medium text-[#2a0c1a]">{selectedApp.contactPhone}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-[#8c6275]">Location:</span>{' '}
                  <span className="font-medium text-[#2a0c1a]">
                    {selectedApp.district}, {selectedApp.city}
                  </span>
                </div>
              </div>

              <div className="rounded border border-[#ece3e7] bg-[#faf7f8] p-3.5">
                <p className="font-semibold text-[#2a0c1a]">Store Description</p>
                <p className="mt-1 leading-relaxed text-[#49152d]">
                  {selectedApp.storeDescription}
                </p>
              </div>

              {!rejectFormOpen ? (
                <div className="flex justify-end gap-2.5 border-t border-[#f0e6ea] pt-4">
                  <button
                    type="button"
                    disabled={deciding}
                    onClick={() => setRejectFormOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded border border-red-300 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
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
                <form onSubmit={handleReject} className="space-y-3 border-t border-[#f0e6ea] pt-4">
                  <label className="block text-xs font-medium text-[#2a0c1a]">
                    Rejection Reason *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Explain clearly what needs to be updated..."
                    className="w-full rounded border border-[#e5dce0] bg-[#faf7f8] px-3 py-2 text-xs text-[#2a0c1a] focus:border-[#b52e65] focus:bg-white focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRejectFormOpen(false)}
                      className="rounded border border-[#e5dce0] px-3.5 py-1.5 text-xs font-medium text-[#66344b]"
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
          </div>
        </div>
      )}
    </div>
  );
}
