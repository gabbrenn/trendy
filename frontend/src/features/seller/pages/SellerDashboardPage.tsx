import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Headphones,
  MapPin,
  Package,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { sellerApi } from '../../../services/sellerApi';
import type { SellerDashboardResponse } from '../../../types/seller';

export function SellerDashboardPage() {
  const { accessToken } = useAuth();
  const [data, setData] = useState<SellerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    sellerApi
      .getSellerDashboard(accessToken)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load seller dashboard.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const activityItems = useMemo(() => {
    if (!data) return [];
    const items: Array<{
      id: string;
      title: string;
      timestamp: string;
      type: 'approved' | 'submitted' | 'created';
    }> = [];

    if (data.seller.approvedAt) {
      items.push({
        id: 'approved',
        title: 'Your seller application was approved',
        timestamp: data.seller.approvedAt,
        type: 'approved',
      });
    }
    if (data.application?.submittedAt) {
      items.push({
        id: 'submitted',
        title: 'Seller application submitted for review',
        timestamp: data.application.submittedAt,
        type: 'submitted',
      });
    }
    items.push({
      id: 'created',
      title: 'Independent Seller store record created',
      timestamp: data.seller.createdAt,
      type: 'created',
    });

    return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-16 animate-pulse rounded-md bg-white" />
        <div className="h-28 animate-pulse rounded-md bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="h-24 animate-pulse rounded-md bg-white" />
          <div className="h-24 animate-pulse rounded-md bg-white" />
          <div className="h-24 animate-pulse rounded-md bg-white" />
          <div className="h-24 animate-pulse rounded-md bg-white" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        role="alert"
        className="rounded-md border border-red-300 bg-red-50 p-4 text-xs text-red-700"
      >
        {error ?? 'Unable to load seller dashboard.'}
      </div>
    );
  }

  const { seller, application } = data;
  const locationText = [seller.district, seller.city].filter(Boolean).join(', ') || 'Rwanda';

  return (
    <div className="space-y-5">
      {/* Main Heading & Approval Badge */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#b52e65] uppercase">
            Seller Dashboard
          </p>
          <h1 className="mt-0.5 text-xl font-bold text-[#2a0c1a] sm:text-2xl">
            Welcome back, {seller.storeName}
          </h1>
          <p className="mt-0.5 text-xs text-[#66344b]">
            Manage your store, track your performance and get ready for more sales.
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <div className="text-xs leading-tight">
            <p className="font-semibold text-emerald-800">Approved Seller</p>
            <p className="text-[11px] text-emerald-700">
              {seller.approvedAt
                ? `Since ${new Date(seller.approvedAt).toLocaleDateString()}`
                : 'Active on TRENDY'}
            </p>
          </div>
        </div>
      </div>

      {/* Store Identity Panel */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#e8dde2] bg-white p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md bg-[#49152d] text-white">
            <Store className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#2a0c1a]">{seller.storeName}</h2>
              <CheckCircle2 className="h-4 w-4 text-[#b52e65]" aria-label="Verified store" />
            </div>
            <p className="mt-0.5 line-clamp-2 max-w-2xl text-xs text-[#66344b]">
              {seller.description || 'TRENDY Independent Seller Store'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs text-[#66344b]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#8c6275]" />
                {locationText}
              </span>
              {application?.businessCategory && (
                <>
                  <span className="text-[#d9b6c5]">•</span>
                  <span className="rounded bg-[#f9edf2] px-2 py-0.5 text-[11px] font-medium text-[#b52e65]">
                    {application.businessCategory}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <Link
          to="/seller/profile"
          className="inline-flex items-center gap-1.5 rounded border border-[#e2d4db] bg-white px-3.5 py-2 text-xs font-medium text-[#2a0c1a] transition-colors hover:border-[#b52e65] hover:text-[#b52e65]"
        >
          <Edit3 className="h-3.5 w-3.5" />
          Edit Store Profile
        </Link>
      </div>

      {/* 4-Column Statistics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f9edf2] text-[#8a1c4a]">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#66344b]">Store Status</p>
            <p
              className={`mt-0.5 text-lg font-bold ${
                seller.status === 'ACTIVE' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {seller.status === 'ACTIVE' ? 'Active' : seller.status}
            </p>
            <p className="text-[11px] text-[#8c6275]">Your store is registered on TRENDY</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f9edf2] text-[#8a1c4a]">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#66344b]">Store Performance</p>
            <p className="mt-0.5 text-lg font-bold text-[#2a0c1a]">—</p>
            <p className="text-[11px] text-[#8c6275]">Orders module upcoming</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f9edf2] text-[#8a1c4a]">
            <ShoppingCart className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#66344b]">Total Sales</p>
            <p className="mt-0.5 text-lg font-bold text-[#2a0c1a]">—</p>
            <p className="text-[11px] text-[#8c6275]">Settlements upcoming</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-md border border-[#e8dde2] bg-white p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#f9edf2] text-[#8a1c4a]">
            <Star className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-[#66344b]">Customer Rating</p>
            <p className="mt-0.5 text-lg font-bold text-[#2a0c1a]">—</p>
            <p className="text-[11px] text-[#8c6275]">Reviews module upcoming</p>
          </div>
        </div>
      </div>

      {/* Lower Section: Recent Activity + Quick Actions */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Recent Activity */}
        <div className="rounded-md border border-[#e8dde2] bg-white">
          <div className="flex items-center justify-between border-b border-[#f0e6ea] px-5 py-3.5">
            <h2 className="text-sm font-semibold text-[#2a0c1a]">Recent Activity</h2>
            <Link
              to="/seller/profile"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#b52e65] hover:underline"
            >
              Store Profile <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <ul className="divide-y divide-[#f0e6ea] px-5 py-2">
            {activityItems.map((item) => (
              <li key={item.id} className="flex items-start gap-3 py-3">
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    item.type === 'approved'
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-[#faf7f8] text-[#7c1d45]'
                  }`}
                >
                  {item.type === 'approved' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : item.type === 'submitted' ? (
                    <ClipboardCheck className="h-3.5 w-3.5" />
                  ) : (
                    <Store className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#2a0c1a]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#8c6275]">
                    {new Date(item.timestamp).toLocaleString()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Quick Actions */}
        <div className="rounded-md border border-[#e8dde2] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#2a0c1a]">Quick Actions</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link
              to="/seller/profile"
              className="flex flex-col items-center justify-center rounded border border-[#ece3e7] bg-[#faf7f8] p-4 text-center transition-colors hover:border-[#b52e65]"
            >
              <Store className="h-5 w-5 text-[#8a1c4a]" />
              <span className="mt-2 text-xs font-semibold text-[#2a0c1a]">
                Update Store Profile
              </span>
              <span className="mt-0.5 text-[11px] text-[#8c6275]">
                View store &amp; edit owner contact
              </span>
            </Link>

            <div
              aria-disabled="true"
              className="relative flex flex-col items-center justify-center rounded border border-dashed border-[#e5dce0] bg-[#faf7f8]/60 p-4 text-center opacity-70"
            >
              <span className="absolute top-2 right-2 rounded bg-[#f9edf2] px-1.5 py-0.5 text-[10px] font-medium text-[#b52e65]">
                Soon
              </span>
              <Package className="h-5 w-5 text-[#8c6275]" />
              <span className="mt-2 text-xs font-semibold text-[#2a0c1a]">Manage Products</span>
              <span className="mt-0.5 text-[11px] text-[#8c6275]">Add and manage products</span>
            </div>

            <div
              aria-disabled="true"
              className="relative flex flex-col items-center justify-center rounded border border-dashed border-[#e5dce0] bg-[#faf7f8]/60 p-4 text-center opacity-70"
            >
              <span className="absolute top-2 right-2 rounded bg-[#f9edf2] px-1.5 py-0.5 text-[10px] font-medium text-[#b52e65]">
                Soon
              </span>
              <BarChart3 className="h-5 w-5 text-[#8c6275]" />
              <span className="mt-2 text-xs font-semibold text-[#2a0c1a]">View Analytics</span>
              <span className="mt-0.5 text-[11px] text-[#8c6275]">Track your performance</span>
            </div>

            <Link
              to="/contact"
              className="flex flex-col items-center justify-center rounded border border-[#ece3e7] bg-[#faf7f8] p-4 text-center transition-colors hover:border-[#b52e65]"
            >
              <Headphones className="h-5 w-5 text-[#8a1c4a]" />
              <span className="mt-2 text-xs font-semibold text-[#2a0c1a]">Contact Support</span>
              <span className="mt-0.5 text-[11px] text-[#8c6275]">
                Get help when you need it
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
