import { CheckCircle2, Edit3, MapPin, Plus, Star, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { accountApi } from '../../../services/accountApi';
import { ApiError } from '../../../services/api';
import type { AddressPayload, CustomerAddress } from '../../../types/account';

const EMPTY_FORM: AddressPayload = {
  label: 'Home',
  recipientName: '',
  phone: '',
  country: 'Rwanda',
  province: 'Kigali',
  district: '',
  sector: '',
  streetAddress: '',
  deliveryInstructions: '',
  isDefault: false,
};

export function AccountAddressesPage() {
  const { accessToken } = useAuth();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressPayload>(EMPTY_FORM);

  const loadAddresses = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const list = await accountApi.listAddresses(accessToken);
      setAddresses(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load addresses.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, isDefault: addresses.length === 0 });
    setFormOpen(true);
    setError(null);
    setSuccess(null);
  };

  const openEditForm = (addr: CustomerAddress) => {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipientName: addr.recipientName,
      phone: addr.phone,
      country: addr.country,
      province: addr.province,
      district: addr.district,
      sector: addr.sector ?? '',
      streetAddress: addr.streetAddress,
      deliveryInstructions: addr.deliveryInstructions ?? '',
      isDefault: addr.isDefault,
    });
    setFormOpen(true);
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;

    setError(null);
    setSuccess(null);

    if (
      !form.label.trim() ||
      !form.recipientName.trim() ||
      !form.phone.trim() ||
      !form.province.trim() ||
      !form.district.trim() ||
      !form.streetAddress.trim()
    ) {
      setError('Please fill in all required address fields.');
      return;
    }

    setSaving(true);
    try {
      const payload: AddressPayload = {
        ...form,
        label: form.label.trim(),
        recipientName: form.recipientName.trim(),
        phone: form.phone.trim(),
        country: form.country?.trim() || 'Rwanda',
        province: form.province.trim(),
        district: form.district.trim(),
        sector: form.sector?.trim() || undefined,
        streetAddress: form.streetAddress.trim(),
        deliveryInstructions: form.deliveryInstructions?.trim() || undefined,
      };

      if (editingId) {
        await accountApi.updateAddress(accessToken, editingId, payload);
        setSuccess('Delivery address updated.');
      } else {
        await accountApi.createAddress(accessToken, payload);
        setSuccess('Delivery address added.');
      }
      setFormOpen(false);
      await loadAddresses();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save delivery address.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    if (!accessToken) return;
    setError(null);
    setSuccess(null);
    try {
      await accountApi.setDefaultAddress(accessToken, addressId);
      setSuccess('Default delivery address updated.');
      await loadAddresses();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to set default address.');
    }
  };

  const handleDelete = async (addressId: string) => {
    if (!accessToken) return;
    setError(null);
    setSuccess(null);
    try {
      await accountApi.deleteAddress(accessToken, addressId);
      setSuccess('Delivery address deleted.');
      await loadAddresses();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete address.');
    }
  };

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Delivery Addresses</h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Manage discreet delivery locations across Rwanda.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-burgundy)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--brand-magenta)]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Address
        </button>
      </div>

      <div className="p-5 sm:p-6">
        {error && (
          <div
            role="alert"
            className="mb-4 rounded border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-400"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-4 rounded border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-500"
          >
            {success}
          </div>
        )}

        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="mb-6 rounded-md border border-[var(--border-strong)] bg-[var(--bg-page)] p-4 sm:p-5"
            noValidate
          >
            <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {editingId ? 'Edit Delivery Address' : 'New Delivery Address'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close address form"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Address Label *
                </label>
                <input
                  type="text"
                  required
                  value={form.label}
                  onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                  placeholder="Home, Office, etc."
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Recipient Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.recipientName}
                  onChange={(e) => setForm((f) => ({ ...f, recipientName: e.target.value }))}
                  placeholder="Full name"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+250788123456"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Province / City *
                </label>
                <input
                  type="text"
                  required
                  value={form.province}
                  onChange={(e) => setForm((f) => ({ ...f, province: e.target.value }))}
                  placeholder="Kigali"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  District *
                </label>
                <input
                  type="text"
                  required
                  value={form.district}
                  onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                  placeholder="Gasabo"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Sector
                </label>
                <input
                  type="text"
                  value={form.sector ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, sector: e.target.value }))}
                  placeholder="Kimironko"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Street Address / House Details *
                </label>
                <input
                  type="text"
                  required
                  value={form.streetAddress}
                  onChange={(e) => setForm((f) => ({ ...f, streetAddress: e.target.value }))}
                  placeholder="KG 15 Ave, Gate 12"
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Discreet Delivery Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={form.deliveryInstructions ?? ''}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, deliveryInstructions: e.target.value }))
                  }
                  placeholder="Call on arrival, leave with security, etc."
                  className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>
            </div>

            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={Boolean(form.isDefault)}
                onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
                className="rounded border-[var(--border-strong)] accent-[var(--brand-magenta)]"
              />
              Set as default delivery address
            </label>

            <div className="mt-4 flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded bg-[var(--brand-burgundy)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--brand-magenta)] disabled:opacity-60"
              >
                {saving ? 'Saving...' : editingId ? 'Update Address' : 'Save Address'}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="space-y-3">
            <div className="h-24 animate-pulse rounded bg-[var(--bg-page)]" />
            <div className="h-24 animate-pulse rounded bg-[var(--bg-page)]" />
          </div>
        ) : addresses.length === 0 ? (
          <div className="rounded border border-dashed border-[var(--border-strong)] p-8 text-center">
            <MapPin className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
              No delivery addresses saved yet
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Add your home or preferred pickup location for discreet checkout.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)]">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className={`flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-start ${
                  addr.isDefault ? 'bg-[var(--bg-surface-elevated)]/40' : ''
                }`}
              >
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {addr.label}
                    </span>
                    {addr.isDefault && (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--brand-magenta)] px-2 py-0.5 text-[10px] font-medium text-white">
                        <CheckCircle2 className="h-3 w-3" /> Default
                      </span>
                    )}
                  </div>
                  <p className="font-medium text-[var(--text-primary)]">{addr.recipientName}</p>
                  <p className="text-[var(--text-secondary)]">
                    {addr.streetAddress} ·{' '}
                    {[addr.sector, addr.district, addr.province].filter(Boolean).join(', ')},{' '}
                    {addr.country}
                  </p>
                  <p className="text-[var(--text-muted)]">{addr.phone}</p>
                  {addr.deliveryInstructions && (
                    <p className="pt-1 text-[11px] text-[var(--text-muted)]">
                      Instructions: {addr.deliveryInstructions}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr.id)}
                      className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
                    >
                      <Star className="h-3 w-3" />
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditForm(addr)}
                    className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
