import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Save,
  Shield,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { accountApi } from '../../../services/accountApi';
import { ApiError } from '../../../services/api';
import type { ActiveSession, CustomerPreference } from '../../../types/account';

export function AccountSecurityPage() {
  const { accessToken, user } = useAuth();

  const [prefs, setPrefs] = useState<CustomerPreference | null>(null);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loading, setLoading] = useState(true);

  const [prefSaving, setPrefSaving] = useState(false);
  const [prefError, setPrefError] = useState<string | null>(null);
  const [prefSuccess, setPrefSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const [sessionError, setSessionError] = useState<string | null>(null);
  const [sessionSuccess, setSessionSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [prefData, sessionList] = await Promise.all([
        accountApi.getPreferences(accessToken),
        accountApi.listActiveSessions(accessToken),
      ]);
      setPrefs(prefData);
      setSessions(sessionList);
    } catch (err) {
      setPrefError(err instanceof ApiError ? err.message : 'Unable to load settings.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSavePreferences = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !prefs) return;

    setPrefError(null);
    setPrefSuccess(null);
    setPrefSaving(true);
    try {
      const updated = await accountApi.updatePreferences(accessToken, {
        preferredLanguage: prefs.preferredLanguage,
        currency: prefs.currency,
        discreetPackaging: prefs.discreetPackaging,
        discreetBilling: prefs.discreetBilling,
        emailNotifications: prefs.emailNotifications,
        smsNotifications: prefs.smsNotifications,
        marketingOptIn: prefs.marketingOptIn,
      });
      setPrefs(updated);
      setPrefSuccess('Account preferences saved.');
    } catch (err) {
      setPrefError(err instanceof ApiError ? err.message : 'Failed to update preferences.');
    } finally {
      setPrefSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    setPwError(null);
    setPwSuccess(null);

    if (!currentPassword || !newPassword) {
      setPwError('Please fill in both your current and new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await accountApi.changePassword(accessToken, {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwSuccess(res.message);
      const updatedSessions = await accountApi.listActiveSessions(accessToken);
      setSessions(updatedSessions);
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : 'Unable to change password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (!accessToken) return;
    setSessionError(null);
    setSessionSuccess(null);
    try {
      await accountApi.revokeSession(accessToken, sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setSessionSuccess('Session signed out.');
    } catch (err) {
      setSessionError(err instanceof ApiError ? err.message : 'Failed to revoke session.');
    }
  };

  const handleRevokeOthers = async () => {
    if (!accessToken) return;
    setSessionError(null);
    setSessionSuccess(null);
    try {
      const res = await accountApi.revokeOtherSessions(accessToken);
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      setSessionSuccess(res.message);
    } catch (err) {
      setSessionError(err instanceof ApiError ? err.message : 'Failed to revoke other sessions.');
    }
  };

  if (loading) {
    return (
      <div className="h-96 animate-pulse rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
    );
  }

  return (
    <div className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <section className="p-5 sm:p-6">
        <div className="border-b border-[var(--border-subtle)] pb-3">
          <h1 className="flex items-center gap-2 text-lg font-semibold text-[var(--text-primary)]">
            <Sliders className="h-4 w-4 text-[var(--brand-magenta)]" />
            Preferences &amp; Privacy
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Control discreet packaging, billing privacy, language, and notifications.
          </p>
        </div>

        {prefError && (
          <div
            role="alert"
            className="mt-4 rounded border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-400"
          >
            {prefError}
          </div>
        )}
        {prefSuccess && (
          <div
            role="status"
            className="mt-4 rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-500"
          >
            {prefSuccess}
          </div>
        )}

        {prefs && (
          <form onSubmit={handleSavePreferences} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pref-language"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Preferred Language
                </label>
                <select
                  id="pref-language"
                  value={prefs.preferredLanguage}
                  onChange={(e) =>
                    setPrefs((p) => (p ? { ...p, preferredLanguage: e.target.value } : p))
                  }
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                >
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                  <option value="rw">Kinyarwanda</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pref-currency"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Display Currency
                </label>
                <select
                  id="pref-currency"
                  value={prefs.currency}
                  onChange={(e) => setPrefs((p) => (p ? { ...p, currency: e.target.value } : p))}
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                >
                  <option value="RWF">RWF (Rwandan Franc)</option>
                  <option value="USD">USD (US Dollar)</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)] bg-[var(--bg-page)]">
              {[
                {
                  key: 'discreetPackaging' as const,
                  title: 'Discreet Unmarked Packaging',
                  desc: 'Ship all orders in plain, unbranded packaging with no product details.',
                },
                {
                  key: 'discreetBilling' as const,
                  title: 'Discreet Billing Descriptor',
                  desc: 'Use a neutral merchant label on payment receipts and statements.',
                },
                {
                  key: 'emailNotifications' as const,
                  title: 'Order & Account Email Updates',
                  desc: 'Receive security alerts and order status updates via email.',
                },
                {
                  key: 'smsNotifications' as const,
                  title: 'SMS Delivery Alerts',
                  desc: 'Receive confidential SMS updates when a courier is arriving.',
                },
                {
                  key: 'marketingOptIn' as const,
                  title: 'Curated Promotions & New Arrivals',
                  desc: 'Occasional private offers and wellness guides from TRENDY.',
                },
              ].map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex cursor-pointer items-start justify-between gap-4 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-medium text-[var(--text-primary)]">{toggle.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{toggle.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[toggle.key])}
                    onChange={(e) =>
                      setPrefs((p) => (p ? { ...p, [toggle.key]: e.target.checked } : p))
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--border-strong)] accent-[var(--brand-magenta)]"
                  />
                </label>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={prefSaving}
                className="inline-flex items-center gap-2 rounded bg-[var(--brand-burgundy)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--brand-magenta)] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {prefSaving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="p-5 sm:p-6">
        <div className="border-b border-[var(--border-subtle)] pb-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4 text-[var(--brand-magenta)]" />
            Password &amp; Verification
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Keep your account protected with a strong password and verified contacts.
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <div className="flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs">
            <CheckCircle2
              className={`h-3.5 w-3.5 ${user?.emailVerifiedAt ? 'text-emerald-500' : 'text-amber-500'}`}
            />
            <span>Email: {user?.emailVerifiedAt ? 'Verified' : 'Unverified'}</span>
            {user?.email && !user.emailVerifiedAt && (
              <Link
                to="/verify-email"
                className="ml-1 font-medium text-[var(--brand-magenta)] hover:underline"
              >
                Verify
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs">
            <CheckCircle2
              className={`h-3.5 w-3.5 ${user?.phoneVerifiedAt ? 'text-emerald-500' : 'text-amber-500'}`}
            />
            <span>Phone: {user?.phoneVerifiedAt ? 'Verified' : 'Unverified'}</span>
            {!user?.phoneVerifiedAt && (
              <Link
                to="/verify-phone"
                className="ml-1 font-medium text-[var(--brand-magenta)] hover:underline"
              >
                Verify
              </Link>
            )}
          </div>
        </div>

        {pwError && (
          <div
            role="alert"
            className="mt-4 rounded border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-400"
          >
            {pwError}
          </div>
        )}
        {pwSuccess && (
          <div
            role="status"
            className="mt-4 rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-500"
          >
            {pwSuccess}
          </div>
        )}

        <form onSubmit={handleChangePassword} className="mt-4 space-y-4" noValidate>
          <div>
            <label
              htmlFor="current-password"
              className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
            >
              Current password
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] py-2 pr-10 pl-3 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((p) => !p)}
                aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="new-password"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                New password
              </label>
              <input
                id="new-password"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, upper, lower, number"
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Confirm new password
              </label>
              <input
                id="confirm-new-password"
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center gap-2 rounded bg-[var(--brand-burgundy)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--brand-magenta)] disabled:opacity-60"
            >
              <Shield className="h-3.5 w-3.5" />
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>

      <section className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--text-primary)]">
              <Laptop className="h-4 w-4 text-[var(--brand-magenta)]" />
              Active Sessions
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Devices currently signed in to your TRENDY account.
            </p>
          </div>
          {sessions.length > 1 && (
            <button
              type="button"
              onClick={handleRevokeOthers}
              className="rounded border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-red-500/50 hover:text-red-400"
            >
              Sign out other sessions
            </button>
          )}
        </div>

        {sessionError && (
          <div
            role="alert"
            className="mt-4 rounded border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-400"
          >
            {sessionError}
          </div>
        )}
        {sessionSuccess && (
          <div
            role="status"
            className="mt-4 rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-500"
          >
            {sessionSuccess}
          </div>
        )}

        <div className="mt-4 divide-y divide-[var(--border-subtle)] rounded border border-[var(--border-subtle)]">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {session.userAgent || 'Web Browser Session'}
                  </p>
                  {session.isCurrent && (
                    <span className="shrink-0 rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-500">
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  IP: {session.ipAddress || 'Unknown'} · Signed in{' '}
                  {new Date(session.createdAt).toLocaleDateString()}
                </p>
              </div>
              {!session.isCurrent && (
                <button
                  type="button"
                  onClick={() => handleRevokeSession(session.id)}
                  className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
