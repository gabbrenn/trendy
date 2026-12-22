import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { accountApi } from '../../../services/accountApi';
import { ApiError } from '../../../services/api';
import type { WishlistItem } from '../../../types/account';
import { formatRwf } from '../../../utils/format';

export function AccountWishlistPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadWishlist = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const data = await accountApi.getWishlist(accessToken);
      setItems(data.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load wishlist.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadWishlist();
  }, [loadWishlist]);

  const handleRemove = async (productId: string) => {
    if (!accessToken) return;
    setError(null);
    setSuccess(null);
    setRemovingId(productId);
    try {
      await accountApi.removeFromWishlist(accessToken, productId);
      setItems((prev) => prev.filter((item) => item.productId !== productId));
      setSuccess('Item removed from your wishlist.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove item.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4 sm:px-6">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Saved Wishlist</h1>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Products saved privately to your account.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
        >
          <ShoppingBag className="h-3.5 w-3.5" />
          Browse Storefront
        </Link>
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

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="h-48 animate-pulse rounded bg-[var(--bg-page)]" />
            <div className="h-48 animate-pulse rounded bg-[var(--bg-page)]" />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded border border-dashed border-[var(--border-strong)] p-8 text-center">
            <Heart className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
              Your wishlist is empty
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Save products from the storefront to revisit them here.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center gap-2 rounded bg-[var(--brand-burgundy)] px-4 py-2 text-xs font-medium text-white hover:bg-[var(--brand-magenta)]"
            >
              Explore Collection
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)]"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[var(--bg-surface-elevated)]">
                  {item.productImageUrl ? (
                    <img
                      src={item.productImageUrl}
                      alt={item.productName}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                      <Heart className="h-6 w-6" />
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  {item.categoryName && (
                    <p className="text-[10px] font-semibold tracking-wider text-[var(--brand-magenta)] uppercase">
                      {item.categoryName}
                    </p>
                  )}
                  <h2 className="mt-0.5 line-clamp-1 text-sm font-medium text-[var(--text-primary)]">
                    {item.productName}
                  </h2>
                  {typeof item.priceRwf === 'number' && (
                    <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                      {formatRwf(item.priceRwf)}
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                    {item.productSlug && (
                      <Link
                        to={`/products/${item.productSlug}`}
                        className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-center text-xs font-medium text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
                      >
                        View
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={removingId === item.productId}
                      onClick={() => handleRemove(item.productId)}
                      aria-label={`Remove ${item.productName} from wishlist`}
                      className="inline-flex items-center justify-center gap-1 rounded border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
