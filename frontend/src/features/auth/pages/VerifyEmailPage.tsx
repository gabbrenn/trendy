import { CheckCircle2, Mail } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { authApi } from '../../../services/authApi';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const { accessToken, user, refreshUser } = useAuth();
  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const queryToken = searchParams.get('token');
    if (!queryToken) return;

    setLoading(true);
    authApi
      .confirmEmailVerification(queryToken)
      .then(async (res) => {
        setStatusMessage(res.message);
        if (accessToken) {
          await refreshUser();
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Invalid or expired verification link.');
      })
      .finally(() => setLoading(false));
  }, [searchParams, accessToken, refreshUser]);

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    if (!token.trim()) {
      setError('Please enter your verification token.');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.confirmEmailVerification(token.trim());
      setStatusMessage(res.message);
      if (accessToken) {
        await refreshUser();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Email verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!accessToken) return;
    setError(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await authApi.requestEmailVerification(accessToken);
      setStatusMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send verification email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Verify Email"
      subtitle="Confirm your email address to secure your TRENDY account."
    >
      <div className="space-y-4">
        {statusMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label htmlFor="verify-email-token" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Verification Token
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="verify-email-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste verification token"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-2.5 pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)] disabled:opacity-60"
          >
            {loading ? 'Verifying...' : 'Confirm Email'}
          </button>
        </form>

        {accessToken && user?.email && !user.emailVerifiedAt && (
          <button
            type="button"
            disabled={loading}
            onClick={handleResend}
            className="w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-6 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)]"
          >
            Resend Verification Email to {user.email}
          </button>
        )}

        <p className="text-center text-xs text-[var(--text-secondary)]">
          <Link to={accessToken ? '/account' : '/login'} className="font-semibold text-[var(--brand-magenta)] hover:underline">
            {accessToken ? 'Back to Account' : 'Back to Sign In'}
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
