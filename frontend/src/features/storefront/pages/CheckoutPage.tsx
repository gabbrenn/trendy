import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Plus,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../../app/providers/CartProvider';
import { useAuth } from '../../../hooks/useAuth';
import { accountApi } from '../../../services/accountApi';
import { ApiError } from '../../../services/api';
import { shoppingApi } from '../../../services/shoppingApi';
import type { CustomerAddress } from '../../../types/account';
import type { CheckoutPreview, DeliveryAddressInput } from '../../../types/shopping';
import { formatRwf } from '../../../utils/format';

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

const EMPTY_ADDRESS: DeliveryAddressInput = {
  recipientName: '',
  phone: '',
  country: 'Rwanda',
  province: 'Kigali City',
  district: '',
  sector: '',
  streetAddress: '',
  deliveryInstructions: '',
};

export function CheckoutPage() {
  const { isAuthenticated, accessToken, user } = useAuth();
  const { getGuestRawItems, clearGuestRawItems, refreshCart } = useCart();
  const navigate = useNavigate();

  const [preview, setPreview] = useState<CheckoutPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [newAddressLabel, setNewAddressLabel] = useState('Home');

  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [addressForm, setAddressForm] = useState<DeliveryAddressInput>(EMPTY_ADDRESS);

  const [discreetPackaging, setDiscreetPackaging] = useState(true);
  const [discreetBilling, setDiscreetBilling] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey] = useState<string>(() => createIdempotencyKey());

  const loadCheckout = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isAuthenticated && accessToken) {
        const [prev, addrList, prefs] = await Promise.all([
          shoppingApi.previewAuthenticatedCheckout(accessToken),
          accountApi.listAddresses(accessToken),
          accountApi.getPreferences(accessToken).catch(() => null),
        ]);
        setPreview(prev);
        setAddresses(addrList);
        if (addrList.length > 0) {
          const def = addrList.find((a) => a.isDefault) ?? addrList[0];
          setSelectedAddressId(def.id);
          setUseNewAddress(false);
        } else {
          setUseNewAddress(true);
        }
        if (prefs) {
          setDiscreetPackaging(prefs.discreetPackaging);
          setDiscreetBilling(prefs.discreetBilling);
        }
      } else {
        const guestItems = getGuestRawItems();
        if (guestItems.length === 0) {
          setPreview(null);
        } else {
          const prev = await shoppingApi.previewGuestCheckout(guestItems);
          setPreview(prev);
        }
        setUseNewAddress(true);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load checkout.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, accessToken, getGuestRawItems]);

  useEffect(() => {
    void loadCheckout();
  }, [loadCheckout]);

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!preview || !preview.canPlaceOrder || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      if (isAuthenticated && accessToken) {
        let addressIdToUse = !useNewAddress ? selectedAddressId : undefined;

        if (useNewAddress && saveNewAddress) {
          const saved = await accountApi.createAddress(accessToken, {
            label: newAddressLabel.trim() || 'Delivery Address',
            recipientName: addressForm.recipientName.trim(),
            phone: addressForm.phone.trim(),
            country: addressForm.country?.trim() || 'Rwanda',
            province: addressForm.province.trim(),
            district: addressForm.district.trim(),
            sector: addressForm.sector?.trim() || undefined,
            streetAddress: addressForm.streetAddress.trim(),
            deliveryInstructions: addressForm.deliveryInstructions?.trim() || undefined,
            isDefault: addresses.length === 0,
          });
          addressIdToUse = saved.id;
        }

        const res = await shoppingApi.createOrder(accessToken, {
          idempotencyKey,
          ...(addressIdToUse
            ? { addressId: addressIdToUse }
            : { deliveryAddress: addressForm }),
          discreetPackaging,
          discreetBilling,
        });

        await refreshCart();
        navigate(`/orders/${encodeURIComponent(res.order.id)}/confirmation`, {
          state: { order: res.order },
          replace: true,
        });
      } else {
        const guestItems = getGuestRawItems();
        const res = await shoppingApi.createGuestOrder({
          idempotencyKey,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
          guestPhone: guestPhone.trim(),
          deliveryAddress: addressForm,
          items: guestItems,
          discreetPackaging,
          discreetBilling,
        });

        clearGuestRawItems();
        navigate('/checkout/confirmation', {
          state: { order: res.order, isGuest: true },
          replace: true,
        });
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to complete your order. Please review your cart and try again.',
      );
      void loadCheckout();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="h-96 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!preview || preview.cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-xl font-bold text-[var(--text-primary)]">
          Nothing to check out
        </h1>
        <p className="mt-2 text-xs text-[var(--text-secondary)]">
          Add products to your shopping cart before proceeding to checkout.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-xs font-semibold text-white"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/cart"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-magenta)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Cart
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Checkout
          </h1>
        </div>
        {!isAuthenticated && (
          <Link
            to="/login?redirect=/checkout"
            className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-magenta)]"
          >
            Sign in for saved addresses
          </Link>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {!preview.canPlaceOrder && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            One or more items in your cart are unavailable.{' '}
            <Link to="/cart" className="font-bold underline">
              Return to Cart
            </Link>{' '}
            to update your bag.
          </span>
        </div>
      )}

      <form
        onSubmit={(e) => void handlePlaceOrder(e)}
        className="grid gap-8 lg:grid-cols-[1fr_380px]"
      >
        <div className="space-y-6">
          {/* Guest Contact Info */}
          {!isAuthenticated && (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                Contact Information
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={7}
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+250 78..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Delivery Address */}
          <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[var(--brand-magenta)]" />
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Delivery Address
                </h2>
              </div>

              {isAuthenticated && addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setUseNewAddress((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-magenta)] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {useNewAddress ? 'Use Saved Address' : 'Add New Address'}
                </button>
              )}
            </div>

            {isAuthenticated && addresses.length > 0 && !useNewAddress ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const isSelected = selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`rounded-xl border p-3.5 text-left text-xs transition-colors ${
                        isSelected
                          ? 'border-[var(--brand-magenta)] bg-[var(--brand-magenta)]/10'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-base)] hover:border-[var(--brand-magenta)]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--text-primary)]">
                          {addr.label}
                        </span>
                        {isSelected && (
                          <CheckCircle2 className="h-4 w-4 text-[var(--brand-magenta)]" />
                        )}
                      </div>
                      <p className="mt-1 font-medium text-[var(--text-primary)]">
                        {addr.recipientName} • {addr.phone}
                      </p>
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        {addr.streetAddress}, {addr.district}, {addr.province}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                {isAuthenticated && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                      Address Label
                    </label>
                    <input
                      type="text"
                      value={newAddressLabel}
                      onChange={(e) => setNewAddressLabel(e.target.value)}
                      placeholder="Home, Office..."
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Recipient Name *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={addressForm.recipientName}
                    onChange={(e) =>
                      setAddressForm((p) => ({ ...p, recipientName: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Delivery Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={7}
                    value={addressForm.phone}
                    onChange={(e) =>
                      setAddressForm((p) => ({ ...p, phone: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Province *
                  </label>
                  <input
                    type="text"
                    required
                    value={addressForm.province}
                    onChange={(e) =>
                      setAddressForm((p) => ({ ...p, province: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    District *
                  </label>
                  <input
                    type="text"
                    required
                    value={addressForm.district}
                    onChange={(e) =>
                      setAddressForm((p) => ({ ...p, district: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Sector (optional)
                  </label>
                  <input
                    type="text"
                    value={addressForm.sector ?? ''}
                    onChange={(e) =>
                      setAddressForm((p) => ({ ...p, sector: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Street / House Address *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={addressForm.streetAddress}
                    onChange={(e) =>
                      setAddressForm((p) => ({ ...p, streetAddress: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                    Delivery Instructions (optional)
                  </label>
                  <input
                    type="text"
                    value={addressForm.deliveryInstructions ?? ''}
                    onChange={(e) =>
                      setAddressForm((p) => ({
                        ...p,
                        deliveryInstructions: e.target.value,
                      }))
                    }
                    placeholder="Gate code, discreet drop-off instructions..."
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                </div>

                {isAuthenticated && (
                  <label className="sm:col-span-2 flex items-center gap-2 font-medium text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={saveNewAddress}
                      onChange={(e) => setSaveNewAddress(e.target.checked)}
                      className="accent-[var(--brand-magenta)]"
                    />
                    Save this address to {user?.firstName ?? 'my'} account for future orders
                  </label>
                )}
              </div>
            )}
          </section>

          {/* Discreet Preferences */}
          <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-xs">
            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--brand-magenta)]" />
              Privacy &amp; Discreet Handling
            </div>
            <label className="flex items-center gap-2 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={discreetPackaging}
                onChange={(e) => setDiscreetPackaging(e.target.checked)}
                className="accent-[var(--brand-magenta)]"
              />
              Plain, unmarked discreet packaging (recommended)
            </label>
            <label className="flex items-center gap-2 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={discreetBilling}
                onChange={(e) => setDiscreetBilling(e.target.checked)}
                className="accent-[var(--brand-magenta)]"
              />
              Discreet billing descriptor
            </label>
          </section>
        </div>

        {/* Order Review Sidebar */}
        <aside className="h-fit space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Order Review
          </h2>

          <div className="space-y-4 divide-y divide-[var(--border-subtle)]">
            {preview.sellerGroups.map((group) => (
              <div key={group.sellerId} className="pt-3 first:pt-0 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--brand-magenta)]">
                  <Store className="h-3.5 w-3.5" />
                  {group.sellerType === 'PLATFORM' ? 'TRENDY Official' : group.storeName}
                </p>
                {group.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[var(--text-primary)]">
                        {item.product?.name} × {item.quantity}
                      </p>
                      {item.variant && (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.variant.title}
                        </p>
                      )}
                    </div>
                    <span className="font-heading shrink-0 font-semibold text-[var(--text-primary)]">
                      {formatRwf(item.lineTotalRwf)}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="space-y-2 border-y border-[var(--border-subtle)] py-3.5 text-xs">
            <div className="flex items-center justify-between text-[var(--text-secondary)]">
              <span>Subtotal</span>
              <span className="font-heading font-semibold text-[var(--text-primary)]">
                {formatRwf(preview.subtotalRwf)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[var(--text-secondary)]">
              <span>Delivery Fee</span>
              {preview.deliveryFeeConfigured ? (
                <span className="font-heading font-semibold text-[var(--text-primary)]">
                  {formatRwf(preview.deliveryFeeRwf)}
                </span>
              ) : (
                <span className="text-[11px] font-medium text-amber-600">
                  To be confirmed
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-sm font-bold text-[var(--text-primary)]">
            <span>Total</span>
            <span className="font-heading text-lg">{formatRwf(preview.totalRwf)}</span>
          </div>

          {!preview.deliveryFeeConfigured && (
            <p className="rounded-lg bg-[var(--bg-surface-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]">
              Delivery fees are not yet configured for automatic calculation and will be
              confirmed before payment.
            </p>
          )}

          <button
            type="submit"
            disabled={!preview.canPlaceOrder || submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)] disabled:opacity-50"
          >
            {submitting ? 'Placing Order...' : 'Place Order'}
          </button>

          <p className="text-center text-[11px] text-[var(--text-muted)]">
            Your order will be created with status <strong>Pending Payment</strong>.
          </p>
        </aside>
      </form>
    </div>
  );
}
