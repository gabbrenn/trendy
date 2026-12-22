import { Camera, CheckCircle2, Mail, Phone, Save, Trash2, User as UserIcon } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { accountApi } from '../../../services/accountApi';
import { ApiError, resolveApiAssetUrl } from '../../../services/api';
import type { CustomerProfile } from '../../../types/account';

export function AccountProfilePage() {
  const { accessToken, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    accountApi
      .getProfile(accessToken)
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setFirstName(data.firstName ?? '');
        setLastName(data.lastName ?? '');
        setEmail(data.email ?? '');
        setPhone(data.phone ?? '');
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load profile.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  const handleSubmit = async (e: FormEvent) => {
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
      const updated = await accountApi.updateProfile(accessToken, {
        firstName: firstName.trim() || null,
        lastName: lastName.trim() || null,
        email: trimmedEmail || null,
        phone: trimmedPhone || null,
      });
      setProfile(updated);
      await refreshUser();
      setSuccess('Your profile details have been updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !accessToken) return;

    setError(null);
    setSuccess(null);

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Please choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photo must be 5 MB or smaller.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const updated = await accountApi.uploadAvatar(accessToken, file);
      setProfile(updated);
      await refreshUser();
      setSuccess('Profile photo updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to upload profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!accessToken) return;
    setError(null);
    setSuccess(null);
    setUploadingAvatar(true);
    try {
      const updated = await accountApi.removeAvatar(accessToken);
      setProfile(updated);
      await refreshUser();
      setSuccess('Profile photo removed.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to remove profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (loading) {
    return (
      <div className="h-80 animate-pulse rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />
    );
  }

  const avatarSrc = resolveApiAssetUrl(profile?.avatarUrl);
  const initials = (
    (profile?.firstName?.[0] ?? '') + (profile?.lastName?.[0] ?? '') ||
    profile?.email?.[0] ||
    'T'
  ).toUpperCase();

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Profile Information</h1>
        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
          Manage your name, contact details, and profile photo.
        </p>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {error && (
          <div
            role="alert"
            className="rounded border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-500"
          >
            {success}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border-subtle)] pb-6">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt="Profile avatar"
              className="h-14 w-14 rounded border border-[var(--border-strong)] object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded bg-[var(--brand-burgundy)] text-base font-semibold text-white">
              {initials}
            </div>
          )}

          <div className="flex-1">
            <p className="text-sm font-medium text-[var(--text-primary)]">Profile Photo</p>
            <p className="text-xs text-[var(--text-muted)]">JPEG, PNG, or WebP up to 5 MB.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarSelect}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-burgundy)] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[var(--brand-magenta)] disabled:opacity-60"
              >
                <Camera className="h-3.5 w-3.5" />
                {uploadingAvatar ? 'Uploading...' : avatarSrc ? 'Change Photo' : 'Upload Photo'}
              </button>
              {avatarSrc && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-red-500/50 hover:text-red-400 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-first-name"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                First name
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="profile-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-last-name"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Last name
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="profile-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="profile-email"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Email address
                </label>
                {profile?.emailVerifiedAt ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </span>
                ) : profile?.email ? (
                  <Link
                    to="/verify-email"
                    className="text-[11px] font-medium text-[var(--brand-magenta)] hover:underline"
                  >
                    Verify Email
                  </Link>
                ) : null}
              </div>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="profile-phone"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  Phone number
                </label>
                {profile?.phoneVerifiedAt ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-500">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </span>
                ) : (
                  <Link
                    to="/verify-phone"
                    className="text-[11px] font-medium text-[var(--brand-magenta)] hover:underline"
                  >
                    Verify Phone
                  </Link>
                )}
              </div>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+250788123456"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-page)] py-2 pr-3 pl-9 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-[var(--border-subtle)] pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded bg-[var(--brand-burgundy)] px-5 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--brand-magenta)] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
