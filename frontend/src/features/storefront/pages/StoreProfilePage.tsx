import { MapPin, MessageSquare, Package, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GuestInquiryModal } from '../../../components/messaging/GuestInquiryModal';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError, resolveApiAssetUrl } from '../../../services/api';
import { messagingApi } from '../../../services/messagingApi';
import type { PublicStoreProfile } from '../../../types/messaging';
import { formatRwf } from '../../../utils/format';

export function StoreProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const { isAuthenticated, accessToken } = useAuth();
  const navigate = useNavigate();

  const [store, setStore] = useState<PublicStoreProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [guestModalOpen, setGuestModalOpen] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    messagingApi
      .getPublicStoreProfile(slug)
      .then((res) => {
        if (active) setStore(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Store not found.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleContactStore = async () => {
    if (!store) return;
    if (!isAuthenticated || !accessToken) {
      setGuestModalOpen(true);
      return;
    }

    setStartingChat(true);
    setError(null);
    try {
      const conv = await messagingApi.startMarketplaceConversation(accessToken, {
        sellerId: store.id,
      });
      navigate(`/account/messages?conversation=${encodeURIComponent(conv.id)}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to start conversation.',
      );
    } finally {
      setStartingChat(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="h-40 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
      </div>
    );
  }

  if (!store) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <Store className="mx-auto h-12 w-12 text-[var(--text-muted)]" />
        <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          Store Not Found
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {error ?? 'This store is unavailable.'}
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-xs font-semibold text-white"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Store Header */}
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-elevated)] px-3 py-1 text-[11px] font-semibold text-[var(--brand-magenta)]">
            <Store className="h-3.5 w-3.5" />
            {store.type === 'PLATFORM' ? 'TRENDY Official Store' : 'Verified Independent Seller'}
          </span>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            {store.storeName}
          </h1>
          {store.description && (
            <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
              {store.description}
            </p>
          )}
          {(store.city || store.district) && (
            <p className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <MapPin className="h-3.5 w-3.5" />
              {[store.district, store.city].filter(Boolean).join(', ')}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={startingChat}
          onClick={() => void handleContactStore()}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--brand-magenta-hover)] disabled:opacity-50"
        >
          <MessageSquare className="h-4 w-4" />
          {startingChat ? 'Opening Chat...' : 'Contact Store'}
        </button>
      </div>

      {/* Store Products */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          Products from {store.storeName}
        </h2>
        {store.products.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-xs text-[var(--text-muted)]">
            This store has no published products yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {store.products.map((prod) => {
              const imgUrl = resolveApiAssetUrl(prod.primaryImageUrl);
              return (
                <Link
                  key={prod.id}
                  to={`/products/${prod.slug}`}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all hover:border-[var(--brand-magenta)]/60"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[var(--bg-surface-elevated)]">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={prod.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                        <Package className="h-8 w-8 opacity-40" />
                      </div>
                    )}
                  </div>
                  <div className="p-3.5">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
                      {prod.category.name}
                    </p>
                    <h3 className="mt-1 line-clamp-1 text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
                      {prod.name}
                    </h3>
                    <p className="font-heading mt-1.5 text-sm font-bold text-[var(--text-primary)]">
                      {formatRwf(prod.basePriceRwf)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <GuestInquiryModal
        open={guestModalOpen}
        onClose={() => setGuestModalOpen(false)}
        sellerId={store.id}
        sellerName={store.storeName}
      />
    </div>
  );
}
