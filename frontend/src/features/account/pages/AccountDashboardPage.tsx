import {
  ArrowRight,
  ChevronRight,
  Headphones,
  Heart,
  Lock,
  Mail,
  MapPin,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { accountApi } from '../../../services/accountApi';
import { ApiError } from '../../../services/api';
import type { AccountDashboardData } from '../../../types/account';

export function AccountDashboardPage() {
  const { accessToken } = useAuth();
  const [dashboard, setDashboard] = useState<AccountDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    accountApi
      .getDashboard(accessToken)
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load your account.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-24 animate-pulse rounded-md bg-white" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-20 animate-pulse rounded-md bg-white" />
          <div className="h-20 animate-pulse rounded-md bg-white" />
          <div className="h-20 animate-pulse rounded-md bg-white" />
          <div className="h-20 animate-pulse rounded-md bg-white" />
        </div>
        <div className="h-44 animate-pulse rounded-md bg-white" />
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div
        role="alert"
        className="rounded-md border border-red-300 bg-red-50 p-4 text-xs text-red-700"
      >
        {error ?? 'Unable to load your account.'}
      </div>
    );
  }

  const { profile, defaultAddress, counts } = dashboard;
  const firstName = profile.firstName?.trim() || 'there';

  return (
    <div className="space-y-5">
      {/* Greeting & Continue Shopping Banner */}
      <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <h1 className="text-2xl font-bold text-[#2a0c1a] sm:text-[26px]">
            Hello, {firstName}
          </h1>
          <p className="mt-1 text-xs text-[#66344b] sm:text-sm">
            Welcome back to TRENDY. Let&apos;s get you back to shopping!
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-md border border-[#ebd6df] bg-[#faf0f4] p-4 sm:px-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-[#49152d] text-white">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#2a0c1a] sm:text-sm">
              Discover our latest collection
            </p>
            <p className="mt-0.5 text-[11px] text-[#66344b]">Shop the newest styles now.</p>
            <Link
              to="/"
              className="mt-2.5 inline-flex items-center gap-1.5 rounded bg-[#49152d] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#b52e65]"
            >
              Continue Shopping
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* 4-Column Shopping Shortcuts */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <a
          href="#recent-orders"
          className="flex items-center justify-between rounded-md border border-[#e8dde2] bg-white px-4 py-3.5 transition-colors hover:border-[#b52e65]"
        >
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-5 w-5 shrink-0 text-[#b52e65]" />
            <div>
              <p className="text-xs font-semibold text-[#2a0c1a]">My Orders</p>
              <p className="text-[11px] text-[#8c6275]">View your orders</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#8c6275]" />
        </a>

        <Link
          to="/account/wishlist"
          className="flex items-center justify-between rounded-md border border-[#e8dde2] bg-white px-4 py-3.5 transition-colors hover:border-[#b52e65]"
        >
          <div className="flex items-center gap-3">
            <Heart className="h-5 w-5 shrink-0 text-[#b52e65]" />
            <div>
              <p className="text-xs font-semibold text-[#2a0c1a]">My Wishlist</p>
              <p className="text-[11px] text-[#8c6275]">
                {counts.wishlist} {counts.wishlist === 1 ? 'saved item' : 'saved items'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#8c6275]" />
        </Link>

        <Link
          to="/account/addresses"
          className="flex items-center justify-between rounded-md border border-[#e8dde2] bg-white px-4 py-3.5 transition-colors hover:border-[#b52e65]"
        >
          <div className="flex items-center gap-3">
            <MapPin className="h-5 w-5 shrink-0 text-[#b52e65]" />
            <div>
              <p className="text-xs font-semibold text-[#2a0c1a]">My Addresses</p>
              <p className="text-[11px] text-[#8c6275]">
                {counts.addresses} {counts.addresses === 1 ? 'saved address' : 'saved addresses'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#8c6275]" />
        </Link>

        <Link
          to="/account/security"
          className="flex items-center justify-between rounded-md border border-[#e8dde2] bg-white px-4 py-3.5 transition-colors hover:border-[#b52e65]"
        >
          <div className="flex items-center gap-3">
            <Settings className="h-5 w-5 shrink-0 text-[#b52e65]" />
            <div>
              <p className="text-xs font-semibold text-[#2a0c1a]">Account Settings</p>
              <p className="text-[11px] text-[#8c6275]">Update your account</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#8c6275]" />
        </Link>
      </div>

      {/* Recent Orders */}
      <section
        id="recent-orders"
        className="rounded-md border border-[#e8dde2] bg-white"
      >
        <div className="flex items-center justify-between border-b border-[#f0e6ea] px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#2a0c1a]">
            <ShoppingBag className="h-4 w-4 text-[#b52e65]" />
            Recent Orders
          </h2>
          <span className="rounded bg-[#f9edf2] px-2 py-0.5 text-[10px] font-medium text-[#8c6275]">
            Orders Coming Soon
          </span>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 px-5 py-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[#2a0c1a]">
              You haven&apos;t placed any orders yet
            </p>
            <p className="mt-0.5 text-xs text-[#66344b]">
              Your recent purchases and discreet delivery tracking will appear here once checkout is enabled.
            </p>
          </div>
          <Link
            to="/"
            className="shrink-0 rounded bg-[#49152d] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#b52e65]"
          >
            Browse Products
          </Link>
        </div>
      </section>

      {/* Bottom 2-Column Section: Your Account & Need Help */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Your Account & Security */}
        <div className="rounded-md border border-[#e8dde2] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#f0e6ea] pb-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#2a0c1a]">
              <ShieldCheck className="h-4 w-4 text-[#b52e65]" />
              Your Account
            </h2>
            <Link
              to="/account/profile"
              className="text-xs font-medium text-[#b52e65] hover:underline"
            >
              Edit Profile
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#8c6275]" />
                <span className="font-medium text-[#2a0c1a]">
                  {profile.email ?? profile.phone ?? 'No contact set'}
                </span>
                {profile.email && (
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-medium ${
                      profile.emailVerifiedAt
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {profile.emailVerifiedAt ? 'Verified' : 'Unverified'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[#66344b]">
                <Lock className="h-3.5 w-3.5 text-[#8c6275]" />
                <span>Password</span>
                <span className="tracking-widest text-[#2a0c1a]">••••••••••</span>
              </div>

              {defaultAddress && (
                <div className="flex items-center gap-2 text-[#66344b]">
                  <MapPin className="h-3.5 w-3.5 text-[#8c6275]" />
                  <span>
                    Default: {defaultAddress.label} ({defaultAddress.district},{' '}
                    {defaultAddress.province})
                  </span>
                </div>
              )}
            </div>

            <Link
              to="/account/security"
              className="rounded border border-[#ebd6df] bg-[#faf0f4] px-3.5 py-2 text-xs font-medium text-[#49152d] transition-colors hover:border-[#b52e65] hover:text-[#b52e65]"
            >
              Change Password
            </Link>
          </div>
        </div>

        {/* Need Help / Customer Support */}
        <div className="flex items-center justify-between gap-4 rounded-md border border-[#e8dde2] bg-white p-5">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#2a0c1a]">
              <Heart className="h-4 w-4 text-[#b52e65]" />
              Need Help?
            </h2>
            <p className="mt-1.5 text-xs text-[#66344b]">
              Have a question or need assistance? We&apos;re here to help.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                to="/contact"
                className="inline-flex items-center gap-1.5 rounded bg-[#49152d] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#b52e65]"
              >
                <Headphones className="h-3.5 w-3.5" />
                Contact Support
              </Link>
              <Link
                to="/faq"
                className="inline-flex items-center rounded border border-[#e2d4db] px-3.5 py-2 text-xs font-medium text-[#2a0c1a] hover:border-[#b52e65]"
              >
                View FAQ
              </Link>
            </div>
          </div>

          <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-md bg-[#faf0f4] text-[#49152d] sm:flex">
            <Headphones className="h-8 w-8" />
          </div>
        </div>
      </div>
    </div>
  );
}
