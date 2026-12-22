import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { adminApi } from '../../../services/adminApi';
import { ApiError } from '../../../services/api';
import type { AdminUserDetail } from '../../../types/admin';

interface UserDetailModalProps {
  userId: string | null;
  onClose: () => void;
}

export function UserDetailModal({ userId, onClose }: UserDetailModalProps) {
  const { accessToken } = useAuth();
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !accessToken) return;
    let active = true;
    setLoading(true);
    setError(null);
    setDetail(null);

    adminApi
      .getUserDetails(accessToken, userId)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load account details.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, accessToken]);

  if (!userId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Account details"
    >
      <div className="w-full max-w-lg rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">Account Details</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account details"
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <div className="mt-4 space-y-2">
            <div className="h-12 animate-pulse rounded bg-[var(--bg-page)]" />
            <div className="h-20 animate-pulse rounded bg-[var(--bg-page)]" />
          </div>
        )}

        {error && (
          <div className="mt-4 rounded border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
            {error}
          </div>
        )}

        {detail && (
          <div className="mt-4 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {detail.firstName || detail.lastName
                    ? `${detail.firstName ?? ''} ${detail.lastName ?? ''}`.trim()
                    : 'Unnamed User'}
                </p>
                <p className="mt-0.5 text-[var(--text-secondary)]">
                  {detail.email ?? detail.phone ?? detail.id}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                  {detail.role}
                </span>
                <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-500">
                  {detail.accountStatus}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Email Verification</p>
                <p className="mt-1 inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${detail.emailVerifiedAt ? 'text-emerald-500' : 'text-amber-500'}`}
                  />
                  {detail.emailVerifiedAt ? 'Verified' : 'Unverified'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--text-muted)]">Phone Verification</p>
                <p className="mt-1 inline-flex items-center gap-1 font-medium text-[var(--text-primary)]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${detail.phoneVerifiedAt ? 'text-emerald-500' : 'text-amber-500'}`}
                  />
                  {detail.phoneVerifiedAt ? 'Verified' : 'Unverified'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] text-center">
              <div className="p-2.5">
                <p className="text-base font-semibold text-[var(--text-primary)]">
                  {detail.counts.addresses}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">Addresses</p>
              </div>
              <div className="p-2.5">
                <p className="text-base font-semibold text-[var(--text-primary)]">
                  {detail.counts.wishlistItems}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">Wishlist</p>
              </div>
              <div className="p-2.5">
                <p className="text-base font-semibold text-[var(--text-primary)]">
                  {detail.counts.activeSessions}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">Sessions</p>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
              <span>Joined: {new Date(detail.createdAt).toLocaleDateString()}</span>
              <span>
                Last login:{' '}
                {detail.lastLoginAt ? new Date(detail.lastLoginAt).toLocaleString() : 'Never'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
