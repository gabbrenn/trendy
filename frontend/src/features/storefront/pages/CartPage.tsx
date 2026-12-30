import {
  AlertTriangle,
  ArrowRight,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../../app/providers/CartProvider';
import { ApiError, resolveApiAssetUrl } from '../../../services/api';
import { formatRwf } from '../../../utils/format';

export function CartPage() {
  const { cart, loading, error, updateQuantity, removeItem, clearCart } = useCart();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleQuantityChange = async (itemId: string, nextQty: number) => {
    if (nextQty < 1 || nextQty > 50) return;
    setBusyId(itemId);
    setActionError(null);
    try {
      await updateQuantity(itemId, nextQty);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to update quantity.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (itemId: string) => {
    setBusyId(itemId);
    setActionError(null);
    try {
      await removeItem(itemId);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to remove item.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClear = async () => {
    setBusyId('clear');
    setActionError(null);
    try {
      await clearCart();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Unable to clear cart.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="h-8 w-48 animate-pulse rounded bg-[var(--bg-surface)]" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="h-64 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
          <div className="h-52 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Shopping Cart
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {cart.itemCount > 0
              ? `${cart.itemCount} item${cart.itemCount === 1 ? '' : 's'} in your discreet bag`
              : 'Your discreet shopping bag is empty'}
          </p>
        </div>

        {cart.items.length > 0 && (
          <button
            type="button"
            disabled={busyId === 'clear'}
            onClick={() => void handleClear()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:border-rose-400 hover:text-rose-500 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Cart
          </button>
        )}
      </div>

      {(error || actionError) && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {actionError ?? error}
        </div>
      )}

      {cart.hasUnavailableItems && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Some items in your cart are currently unavailable. Please remove them before
            proceeding to checkout.
          </span>
        </div>
      )}

      {cart.items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
          <ShoppingBag className="h-12 w-12 text-[var(--text-muted)] opacity-45" />
          <h2 className="mt-4 text-base font-bold text-[var(--text-primary)]">
            Your cart is empty
          </h2>
          <p className="mt-1.5 max-w-sm text-xs text-[var(--text-secondary)]">
            Explore TRENDY&apos;s curated collection and independent seller stores. Every order
            ships in plain, unmarked packaging.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[var(--brand-magenta-hover)]"
          >
            Browse Collection
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            {cart.items.map((item) => {
              const imgUrl = resolveApiAssetUrl(item.product?.primaryImageUrl);
              const isBusy = busyId === item.id;

              return (
                <article
                  key={item.id}
                  className={`flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                    item.isPurchasable
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                      : 'border-amber-300/80 bg-amber-50/40'
                  }`}
                >
                  <Link
                    to={item.product ? `/products/${item.product.slug}` : '/shop'}
                    className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)]"
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={item.product?.name ?? 'Product'}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                        <Package className="h-6 w-6 opacity-40" />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1 space-y-1">
                    {item.seller && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                        <Store className="h-3 w-3 text-[var(--brand-magenta)]" />
                        {item.seller.type === 'PLATFORM'
                          ? 'TRENDY Official'
                          : item.seller.storeName}
                      </p>
                    )}

                    <Link
                      to={item.product ? `/products/${item.product.slug}` : '/shop'}
                      className="block truncate text-sm font-bold text-[var(--text-primary)] hover:text-[var(--brand-magenta)]"
                    >
                      {item.product?.name ?? 'Unavailable Product'}
                    </Link>

                    {item.variant && (
                      <p className="text-xs text-[var(--text-secondary)]">
                        Option: {item.variant.title}
                      </p>
                    )}

                    {item.isPurchasable ? (
                      <p className="font-heading text-xs font-semibold text-[var(--text-secondary)]">
                        {formatRwf(item.unitPriceRwf)} each
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-amber-700">
                        {item.unavailableReason ?? 'Unavailable'}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-base)]">
                      <button
                        type="button"
                        disabled={isBusy || item.quantity <= 1 || !item.isPurchasable}
                        onClick={() => void handleQuantityChange(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="px-2.5 py-1.5 text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[28px] text-center text-xs font-semibold text-[var(--text-primary)]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy || item.quantity >= 50 || !item.isPurchasable}
                        onClick={() => void handleQuantityChange(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="px-2.5 py-1.5 text-[var(--text-primary)] disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="min-w-[90px] text-right">
                      <p className="font-heading text-sm font-bold text-[var(--text-primary)]">
                        {formatRwf(item.lineTotalRwf)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRemove(item.id)}
                      aria-label="Remove item"
                      className="rounded-full p-2 text-[var(--text-muted)] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Summary Card */}
          <aside className="h-fit space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              Order Summary
            </h2>

            <div className="space-y-2.5 border-y border-[var(--border-subtle)] py-4 text-xs">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>Subtotal ({cart.itemCount} items)</span>
                <span className="font-heading font-semibold text-[var(--text-primary)]">
                  {formatRwf(cart.subtotalRwf)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>Delivery</span>
                <span>Calculated at checkout</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm font-bold text-[var(--text-primary)]">
              <span>Estimated Subtotal</span>
              <span className="font-heading text-base">{formatRwf(cart.subtotalRwf)}</span>
            </div>

            <button
              type="button"
              disabled={cart.hasUnavailableItems || cart.items.length === 0}
              onClick={() => navigate('/checkout')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)] disabled:opacity-50"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </button>

            <Link
              to="/shop"
              className="block text-center text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-magenta)]"
            >
              Continue Shopping
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
