import { CheckCircle2, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../../services/api';
import { authApi } from '../../../services/authApi';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedMessage(null);

    if (!identifier.trim()) {
      setError('Please enter your email address or phone number.');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.forgotPassword(identifier.trim());
      setSubmittedMessage(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Forgot Password"
      subtitle="Enter your email or phone number to receive reset instructions."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {submittedMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submittedMessage}</span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="forgot-identifier" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
            Email address or phone number
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="forgot-identifier"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com or +250788123456"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-2.5 pr-4 pl-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)] disabled:opacity-60"
        >
          {loading ? 'Sending...' : 'Send Reset Instructions'}
        </button>

        <div className="flex items-center justify-between pt-1 text-xs text-[var(--text-secondary)]">
          <Link to="/login" className="font-semibold text-[var(--brand-magenta)] hover:underline">
            Back to Sign In
          </Link>
          <Link to="/reset-password" className="hover:underline">
            Have a reset token?
          </Link>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
