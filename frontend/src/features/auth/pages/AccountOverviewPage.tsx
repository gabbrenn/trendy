import { CheckCircle2, LogOut, Mail, Phone, Shield } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';

export function AccountOverviewPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) {
    return null;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <p className="text-xs font-semibold tracking-widest text-[var(--brand-magenta)] uppercase">
              Authenticated Session
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
              {user.firstName || user.lastName
                ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
                : 'TRENDY Member'}
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Role: <span className="font-semibold text-[var(--text-primary)]">{user.role}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <Mail className="h-4 w-4 text-[var(--brand-magenta)]" />
              Email Verification
            </div>
            <p className="mt-2 text-sm text-[var(--text-primary)]">
              {user.email ?? 'No email added'}
            </p>
            <div className="mt-2 flex items-center justify-between">
              {user.emailVerifiedAt ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                </span>
              ) : (
                <span className="text-xs text-amber-400">Not verified</span>
              )}
              {user.email && !user.emailVerifiedAt && (
                <Link
                  to="/verify-email"
                  className="text-xs font-semibold text-[var(--brand-magenta)] hover:underline"
                >
                  Verify Email
                </Link>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
              <Phone className="h-4 w-4 text-[var(--brand-magenta)]" />
              Phone Verification
            </div>
            <p className="mt-2 text-sm text-[var(--text-primary)]">
              {user.phone ?? 'No phone added'}
            </p>
            <div className="mt-2 flex items-center justify-between">
              {user.phoneVerifiedAt ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                </span>
              ) : (
                <span className="text-xs text-amber-400">Not verified</span>
              )}
              {!user.phoneVerifiedAt && (
                <Link
                  to="/verify-phone"
                  className="text-xs font-semibold text-[var(--brand-magenta)] hover:underline"
                >
                  Verify Phone
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-4 py-3 text-xs text-[var(--text-secondary)]">
          <Shield className="h-4 w-4 shrink-0 text-[var(--brand-magenta)]" />
          <span>
            Profile editing, saved addresses, and order history will be connected in Phase 3.
          </span>
        </div>
      </div>
    </div>
  );
}
