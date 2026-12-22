import { Eye, EyeOff, Lock, LogIn, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import {
  getDefaultRouteForRole,
  resolvePostLoginRedirect,
} from '../../../utils/authRedirect';
import { AuthSplitLayout } from '../components/AuthSplitLayout';

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError('Please enter your email or phone number and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({ identifier: identifier.trim(), password });
      navigate(resolvePostLoginRedirect(loggedInUser.role, from), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isAuthenticated && user) {
    return <Navigate to={resolvePostLoginRedirect(user.role, from) || getDefaultRouteForRole(user.role)} replace />;
  }

  return (
    <AuthSplitLayout
      title="Welcome Back"
      subtitle="Sign in to continue your TRENDY experience."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="login-identifier" className="mb-2 block text-[14px] font-medium text-[var(--text-secondary)]">
            Email address or phone number
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="you@example.com or +250788123456"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-3 pr-4 pl-11 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="login-password" className="mb-2 block text-[14px] font-medium text-[var(--text-secondary)]">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] py-3 pr-11 pl-11 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-1/2 right-3.5 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-[var(--brand-magenta)] hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand-burgundy)] px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[var(--brand-magenta)] disabled:opacity-60 sm:text-base"
        >
          <LogIn className="h-4 w-4" />
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>

        <p className="pt-2 text-center text-sm text-[var(--text-secondary)]">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-[var(--brand-magenta)] hover:underline">
            Create account
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}
