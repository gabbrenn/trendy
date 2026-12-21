import { CheckCircle2, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { authApi } from '../../../services/authApi';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function VerifyPhonePage() {
  const { accessToken, user, refreshUser } = useAuth();
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [providerNotice, setProviderNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async () => {
    if (!accessToken) return;
    setError(null);
    setMessage(null);
    setProviderNotice(null);
    setLoading(true);
    try {
      const res = await authApi.requestPhoneVerification(accessToken, phone.trim() || undefined);
      setMessage(res.message);
      if (!res.providerConfigured) {
        setProviderNotice(
          'External SMS provider is not configured in this environment. Check backend logs for the development OTP.',
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to request verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setError(null);
    setMessage(null);

    if (!code.trim()) {
      setError('Please enter the verification code.');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.confirmPhoneVerification(
        accessToken,
        code.trim(),
        phone.trim() || undefined,
      );
      setMessage(res.message);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Phone verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Verify Phone"
      subtitle="Verify your phone number for delivery updates and account security."
    >
      <div className="space-y-4">
        {message && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}

        {providerNotice && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
            {providerNotice}
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="verify-phone-number" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Phone number
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                id="verify-phone-number"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+250788123456"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-2.5 pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleRequestCode}
              className="shrink-0 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-magenta)] disabled:opacity-60"
            >
              Send Code
            </button>
          </div>
        </div>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div>
            <label htmlFor="verify-phone-code" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              6-digit verification code
            </label>
            <input
              id="verify-phone-code"
              type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter 6-digit code"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)] disabled:opacity-60"
          >
            {loading ? 'Verifying...' : 'Confirm Phone Number'}
          </button>
        </form>

        <p className="text-center text-xs text-[var(--text-secondary)]">
          <Link to="/account" className="font-semibold text-[var(--brand-magenta)] hover:underline">
            Back to Account
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
