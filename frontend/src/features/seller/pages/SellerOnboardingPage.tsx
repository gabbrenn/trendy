import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { sellerApi } from '../../../services/sellerApi';
import type {
  SellerOnboardingStatusResponse,
  SubmitSellerApplicationPayload,
} from '../../../types/seller';

const BUSINESS_CATEGORIES = [
  'Intimate Wellness',
  'Lingerie & Apparel',
  'Personal Care & Bath',
  'Sensual Accessories',
  'Wellness Gifts',
];

export function SellerOnboardingPage() {
  const { accessToken, user, refreshSession } = useAuth();
  const [statusData, setStatusData] = useState<SellerOnboardingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [editingRejected, setEditingRejected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [form, setForm] = useState<SubmitSellerApplicationPayload>({
    applicantFullName:
      user?.firstName || user?.lastName
        ? `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()
        : '',
    businessName: '',
    storeName: '',
    storeDescription: '',
    businessCategory: BUSINESS_CATEGORIES[0],
    contactEmail: user?.email ?? '',
    contactPhone: user?.phone ?? '',
    city: 'Kigali',
    district: '',
    nationalIdOrTin: '',
    notes: '',
  });

  const loadStatus = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const data = await sellerApi.getMyOnboardingStatus(accessToken);
      setStatusData(data);
      if (data.application && data.application.status === 'REJECTED') {
        setForm({
          applicantFullName: data.application.applicantFullName,
          businessName: data.application.businessName ?? '',
          storeName: data.application.storeName,
          storeDescription: data.application.storeDescription,
          businessCategory: data.application.businessCategory,
          contactEmail: data.application.contactEmail,
          contactPhone: data.application.contactPhone,
          city: data.application.city,
          district: data.application.district,
          nationalIdOrTin: data.application.nationalIdOrTin ?? '',
          notes: data.application.notes ?? '',
        });
      }
      if (data.hasSellerAccount && user?.role !== 'INDEPENDENT_SELLER') {
        await refreshSession();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load seller application status.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, user?.role, refreshSession]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    setError(null);
    setSuccess(null);

    if (
      !form.applicantFullName.trim() ||
      !form.storeName.trim() ||
      form.storeDescription.trim().length < 20 ||
      !form.contactEmail.trim() ||
      !form.contactPhone.trim() ||
      !form.city.trim() ||
      !form.district.trim()
    ) {
      setError(
        'Please complete all required fields (store description must be at least 20 characters).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: SubmitSellerApplicationPayload = {
        ...form,
        applicantFullName: form.applicantFullName.trim(),
        businessName: form.businessName?.trim() || undefined,
        storeName: form.storeName.trim(),
        storeDescription: form.storeDescription.trim(),
        businessCategory: form.businessCategory.trim(),
        contactEmail: form.contactEmail.trim(),
        contactPhone: form.contactPhone.trim(),
        city: form.city.trim(),
        district: form.district.trim(),
        nationalIdOrTin: form.nationalIdOrTin?.trim() || undefined,
        notes: form.notes?.trim() || undefined,
      };

      if (statusData?.application?.status === 'REJECTED' && editingRejected) {
        await sellerApi.resubmitApplication(accessToken, statusData.application.id, payload);
        setSuccess('Your updated seller application has been resubmitted for review.');
        setEditingRejected(false);
      } else {
        await sellerApi.submitApplication(accessToken, payload);
        setSuccess('Your seller application has been submitted! We sent a confirmation email.');
      }
      await loadStatus();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit seller application.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="h-72 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
      </div>
    );
  }

  const app = statusData?.application;
  const seller = statusData?.seller;
  const showForm = !app || (app.status === 'REJECTED' && editingRejected);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-12">
      {/* Intro Banner */}
      <div
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-[var(--brand-magenta)] uppercase">
              Sell on TRENDY
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              Independent Seller Onboarding
            </h1>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
              Partner with TRENDY to reach adult-wellness and lifestyle shoppers across Rwanda with discreet fulfillment, trusted brand standards, and your own storefront identity.
            </p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-surface-elevated)] text-[var(--brand-magenta)]">
            <Store className="h-6 w-6" />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { title: 'Verified Marketplace', desc: 'Reviewed applications keep quality high.' },
            { title: 'Discreet Operations', desc: 'Privacy-first fulfillment across Rwanda.' },
            { title: 'Single Account', desc: 'Continue shopping with your same TRENDY login.' },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5"
            >
              <p className="text-xs font-bold text-[var(--text-primary)]">{item.title}</p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-400"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mt-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-500"
        >
          {success}
        </div>
      )}

      {/* Approved State */}
      {seller && (
        <div
          className="mt-6 rounded-2xl border border-emerald-500/40 bg-[var(--bg-surface)] p-6 sm:p-8"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-500" />
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Your Store &ldquo;{seller.storeName}&rdquo; is Approved
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Your account now has Independent Seller access while retaining full customer shopping features.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  to="/seller"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-burgundy)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--brand-magenta)]"
                >
                  Open Seller Dashboard <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/account"
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] px-5 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-magenta)]"
                >
                  Customer Account
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pending State */}
      {!seller && app?.status === 'PENDING' && (
        <div
          className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-6 w-6 shrink-0 text-amber-500" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Application Under Review
                </h2>
                <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-500">
                  PENDING
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Submitted on {new Date(app.submittedAt).toLocaleString()} for proposed store{' '}
                <strong className="text-[var(--text-primary)]">{app.storeName}</strong>. We will email you at{' '}
                <strong>{app.contactEmail}</strong> once reviewed.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[var(--text-muted)]">Applicant:</span>{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {app.applicantFullName}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Category:</span>{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {app.businessCategory}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Location:</span>{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {app.district}, {app.city}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Contact Phone:</span>{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {app.contactPhone}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rejected State */}
      {!seller && app?.status === 'REJECTED' && !editingRejected && (
        <div
          className="mt-6 rounded-2xl border border-red-500/40 bg-[var(--bg-surface)] p-6 sm:p-8"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-400" />
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Application Not Approved
                </h2>
                <span className="rounded-full bg-red-500/10 px-3 py-1 text-xs font-semibold text-red-400">
                  REJECTED
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Proposed store: <strong>{app.storeName}</strong>
              </p>

              {app.rejectionReason && (
                <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-xs">
                  <p className="font-bold text-[var(--text-primary)]">Reviewer Feedback:</p>
                  <p className="mt-1 text-[var(--text-secondary)]">{app.rejectionReason}</p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setEditingRejected(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--brand-burgundy)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[var(--brand-magenta)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Update &amp; Resubmit Application
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Application / Resubmission Form */}
      {showForm && user?.role === 'CUSTOMER' && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8"
          style={{ boxShadow: 'var(--shadow-card)' }}
          noValidate
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {editingRejected ? 'Update & Resubmit Application' : 'Seller Application Form'}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Tell us about yourself and the store you plan to operate on TRENDY.
              </p>
            </div>
            {editingRejected && (
              <button
                type="button"
                onClick={() => setEditingRejected(false)}
                className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Applicant Full Name *
              </label>
              <input
                type="text"
                required
                value={form.applicantFullName}
                onChange={(e) => setForm((f) => ({ ...f, applicantFullName: e.target.value }))}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Registered Business Name (Optional)
              </label>
              <input
                type="text"
                value={form.businessName ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
                placeholder="e.g. Kigali Wellness Ltd"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Proposed Store Name *
              </label>
              <input
                type="text"
                required
                value={form.storeName}
                onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
                placeholder="Your storefront display name"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Primary Category *
              </label>
              <select
                value={form.businessCategory}
                onChange={(e) => setForm((f) => ({ ...f, businessCategory: e.target.value }))}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              >
                {BUSINESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Contact Email *
              </label>
              <input
                type="email"
                required
                value={form.contactEmail}
                onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Contact Phone *
              </label>
              <input
                type="tel"
                required
                value={form.contactPhone}
                onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                placeholder="+250788123456"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                City / Province *
              </label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                District *
              </label>
              <input
                type="text"
                required
                value={form.district}
                onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                placeholder="Gasabo"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                National ID / TIN Reference (Optional)
              </label>
              <input
                type="text"
                value={form.nationalIdOrTin ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, nationalIdOrTin: e.target.value }))}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Store Description * (min 20 characters)
              </label>
              <textarea
                rows={4}
                required
                value={form.storeDescription}
                onChange={(e) => setForm((f) => ({ ...f, storeDescription: e.target.value }))}
                placeholder="Describe the products you plan to offer, quality standards, and fulfillment readiness..."
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                Additional Notes for Reviewers (Optional)
              </label>
              <textarea
                rows={2}
                value={form.notes ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-5">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <ShieldCheck className="h-4 w-4 text-[var(--brand-magenta)]" />
              Reviewed by TRENDY Platform Administrators
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-[var(--brand-burgundy)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-magenta)] disabled:opacity-60"
            >
              {submitting
                ? 'Submitting...'
                : editingRejected
                  ? 'Resubmit Application'
                  : 'Submit Application'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
