import { ArrowLeft, CheckCircle2, Mail, MapPin, Phone, Save, Store, User as UserIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { accountApi } from '../../../services/accountApi';
import { ApiError } from '../../../services/api';
import { sellerApi } from '../../../services/sellerApi';
import type { SellerDashboardResponse } from '../../../types/seller';

export function SellerProfilePage() {
  const { accessToken, refreshUser } = useAuth();
  const [sellerData, setSellerData] = useState<SellerDashboardResponse | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    Promise.all([
      sellerApi.getSellerDashboard(accessToken),
      accountApi.getProfile(accessToken),
    ])
      .then(([dash, profile]) => {
        if (!active) return;
        setSellerData(dash);
        setFirstName(profile.firstName ?? '');
        setLastName(profile.lastName ?? '');
        setEmail(profile.email ?? '');
        setPhone(profile.phone ?? '');
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load store profile.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  const handleSaveOwnerProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    setError(null);
    setSuccess(null);

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedEmail && !trimmedPhone) {
      setError('Please keep at least an email address or a phone number on your account.');
      return;
    }

    setSaving(true);
    try {
      await accountApi.updateProfile(accessToken, {
        firstName: firstName.trim() || null,
        lastName: lastName.trim() || null,
        email: trimmedEmail || null,
        phone: trimmedPhone || null,
      });
      await refreshUser();
      setSuccess('Seller account contact details updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update contact details.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-md bg-white" />
        <div className="h-64 animate-pulse rounded-md bg-white" />
      </div>
    );
  }

  const seller = sellerData?.seller;
  const application = sellerData?.application;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-[#b52e65] uppercase">
            Store Profile
          </p>
          <h1 className="mt-0.5 text-xl font-bold text-[#2a0c1a]">
            {seller?.storeName ?? 'Independent Seller Store'}
          </h1>
        </div>

        <Link
          to="/seller"
          className="inline-flex items-center gap-1.5 rounded border border-[#e2d4db] bg-white px-3.5 py-2 text-xs font-medium text-[#2a0c1a] hover:border-[#b52e65]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Link>
      </div>

      {/* Store Registration Record */}
      {seller && (
        <div className="rounded-md border border-[#e8dde2] bg-white">
          <div className="flex items-center justify-between border-b border-[#f0e6ea] px-5 py-3.5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#2a0c1a]">
              <Store className="h-4 w-4 text-[#8a1c4a]" />
              Registered Store Information
            </h2>
            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              {seller.status}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[11px] text-[#8c6275]">Store Name</p>
              <p className="mt-0.5 font-semibold text-[#2a0c1a]">{seller.storeName}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#8c6275]">Storefront Slug</p>
              <p className="mt-0.5 font-semibold text-[#2a0c1a]">/{seller.slug}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#8c6275]">Business Name</p>
              <p className="mt-0.5 font-medium text-[#2a0c1a]">
                {seller.businessName || 'Independent Individual'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#8c6275]">Primary Category</p>
              <p className="mt-0.5 font-medium text-[#2a0c1a]">
                {application?.businessCategory || 'General'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#8c6275]">Business Email</p>
              <p className="mt-0.5 font-medium text-[#2a0c1a]">
                {seller.businessEmail || 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#8c6275]">Business Phone</p>
              <p className="mt-0.5 font-medium text-[#2a0c1a]">
                {seller.businessPhone || 'Not set'}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-[11px] text-[#8c6275]">Location</p>
              <p className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#2a0c1a]">
                <MapPin className="h-3.5 w-3.5 text-[#8c6275]" />
                {[seller.district, seller.city].filter(Boolean).join(', ') || 'Rwanda'}
              </p>
            </div>
            {seller.description && (
              <div className="sm:col-span-2">
                <p className="text-[11px] text-[#8c6275]">Store Description</p>
                <p className="mt-0.5 leading-relaxed text-[#49152d]">{seller.description}</p>
              </div>
            )}
          </div>
          <div className="border-t border-[#f0e6ea] bg-[#faf7f8] px-5 py-2.5 text-[11px] text-[#8c6275]">
            Storefront branding and public store settings will be editable directly in the upcoming Store Settings phase.
          </div>
        </div>
      )}

      {/* Owner Contact Profile (Functional Backend Update) */}
      <div className="rounded-md border border-[#e8dde2] bg-white">
        <div className="border-b border-[#f0e6ea] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#2a0c1a]">Owner Contact Details</h2>
          <p className="mt-0.5 text-xs text-[#8c6275]">
            Update your personal name, email address, and phone number linked to this seller account.
          </p>
        </div>

        <form onSubmit={handleSaveOwnerProfile} className="space-y-4 p-5" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded border border-red-300 bg-red-50 px-4 py-2 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-700"
            >
              {success}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="seller-owner-first-name"
                className="mb-1 block text-xs font-medium text-[#49152d]"
              >
                First name
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6275]" />
                <input
                  id="seller-owner-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded border border-[#e5dce0] bg-[#faf7f8] py-2 pr-3 pl-9 text-xs text-[#2a0c1a] focus:border-[#b52e65] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="seller-owner-last-name"
                className="mb-1 block text-xs font-medium text-[#49152d]"
              >
                Last name
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6275]" />
                <input
                  id="seller-owner-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded border border-[#e5dce0] bg-[#faf7f8] py-2 pr-3 pl-9 text-xs text-[#2a0c1a] focus:border-[#b52e65] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="seller-owner-email"
                className="mb-1 block text-xs font-medium text-[#49152d]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6275]" />
                <input
                  id="seller-owner-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded border border-[#e5dce0] bg-[#faf7f8] py-2 pr-3 pl-9 text-xs text-[#2a0c1a] focus:border-[#b52e65] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="seller-owner-phone"
                className="mb-1 block text-xs font-medium text-[#49152d]"
              >
                Phone number
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6275]" />
                <input
                  id="seller-owner-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded border border-[#e5dce0] bg-[#faf7f8] py-2 pr-3 pl-9 text-xs text-[#2a0c1a] focus:border-[#b52e65] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-[#f0e6ea] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded bg-[#49152d] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#b52e65] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Contact Details'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
