import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  MessageSquare,
  Package,
  ShieldCheck,
  ShoppingCart,
  Store,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GuestInquiryModal } from '../../../components/messaging/GuestInquiryModal';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError, resolveApiAssetUrl } from '../../../services/api';
import { catalogueApi } from '../../../services/catalogueApi';
import { messagingApi } from '../../../services/messagingApi';
import type { PublicProduct, PublicProductVariant } from '../../../types/catalogue';
import { formatRwf } from '../../../utils/format';

interface ProductDetailPageProps {
  wishlistIds: string[];
  onToggleWishlist: (productId: string, product?: PublicProduct) => void;
  onAddToCart: (product: PublicProduct, variantId?: string | null) => Promise<void> | void;
}

export function ProductDetailPage({
  wishlistIds,
  onToggleWishlist,
  onAddToCart,
}: ProductDetailPageProps) {
  const { slug } = useParams<{ slug: string }>();
  const { isAuthenticated, accessToken } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<PublicProductVariant | null>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [cartFeedback, setCartFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    catalogueApi
      .getPublicProduct(slug)
      .then((res) => {
        if (!active) return;
        setProduct(res);
        setSelectedImageUrl(res.primaryImageUrl ?? res.images[0]?.url ?? null);
        setSelectedVariant(res.variants[0] ?? null);
      })
      .catch(() => {
        if (!active) return;
        setError('This product could not be found or is no longer available.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-xl bg-[var(--bg-surface)]" />
          <div className="space-y-4">
            <div className="h-6 w-1/3 animate-pulse rounded bg-[var(--bg-surface)]" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-[var(--bg-surface)]" />
            <div className="h-24 animate-pulse rounded bg-[var(--bg-surface)]" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <Package className="mx-auto h-12 w-12 text-[var(--text-muted)]" />
        <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          Product Not Found
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {error ?? 'The product you requested is unavailable.'}
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[var(--brand-magenta-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Shop
        </Link>
      </div>
    );
  }

  const activePrice = selectedVariant ? selectedVariant.priceRwf : product.basePriceRwf;
  const activeCompareAt = selectedVariant
    ? selectedVariant.compareAtPriceRwf
    : product.compareAtPriceRwf;
  const activeAvailable = selectedVariant
    ? product.isAvailable && selectedVariant.isAvailable
    : product.isAvailable;
  const isWishlisted = wishlistIds.includes(product.id);
  const mainAssetUrl = resolveApiAssetUrl(selectedImageUrl);

  const handleChatWithSeller = async () => {
    if (!isAuthenticated || !accessToken) {
      setGuestModalOpen(true);
      return;
    }
    setStartingChat(true);
    setChatError(null);
    try {
      const conv = await messagingApi.startMarketplaceConversation(accessToken, {
        productId: product.id,
      });
      navigate(`/account/messages?conversation=${encodeURIComponent(conv.id)}`);
    } catch (err) {
      setChatError(
        err instanceof ApiError ? err.message : 'Unable to start conversation.',
      );
    } finally {
      setStartingChat(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
        <Link to="/" className="hover:text-[var(--brand-magenta)]">
          Home
        </Link>
        <span>/</span>
        <Link to="/shop" className="hover:text-[var(--brand-magenta)]">
          Shop
        </Link>
        {product.category.parent && (
          <>
            <span>/</span>
            <Link
              to={`/shop?category=${encodeURIComponent(product.category.parent.slug)}`}
              className="hover:text-[var(--brand-magenta)]"
            >
              {product.category.parent.name}
            </Link>
          </>
        )}
        <span>/</span>
        <Link
          to={`/shop?category=${encodeURIComponent(product.category.slug)}`}
          className="hover:text-[var(--brand-magenta)]"
        >
          {product.category.name}
        </Link>
      </nav>

      <div className="grid gap-8 md:grid-cols-2 lg:gap-12">
        {/* Image Gallery */}
        <div className="space-y-3">
          <div className="aspect-square overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {mainAssetUrl ? (
              <img
                src={mainAssetUrl}
                alt={product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
                <Package className="h-14 w-14 opacity-30" />
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-5 gap-2.5">
              {product.images.map((img) => {
                const thumbUrl = resolveApiAssetUrl(img.url);
                const isSelected = selectedImageUrl === img.url;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImageUrl(img.url)}
                    className={`aspect-square overflow-hidden rounded-lg border transition-all ${
                      isSelected
                        ? 'border-[var(--brand-magenta)] ring-2 ring-[var(--brand-magenta)]/30'
                        : 'border-[var(--border-subtle)] opacity-80 hover:opacity-100'
                    }`}
                  >
                    {thumbUrl && (
                      <img
                        src={thumbUrl}
                        alt={img.altText || product.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="flex flex-col space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/stores/${encodeURIComponent(product.seller.slug)}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
              >
                <Store className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
                {product.seller.type === 'PLATFORM'
                  ? 'TRENDY Official'
                  : product.seller.storeName}
              </Link>
              {product.brand && (
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Brand: {product.brand}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              {product.name}
            </h1>

            {product.shortDescription && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                {product.shortDescription}
              </p>
            )}
          </div>

          {/* Pricing & Availability */}
          <div className="flex flex-wrap items-baseline gap-3 border-y border-[var(--border-subtle)] py-4">
            <span className="font-heading text-2xl font-bold text-[var(--text-primary)]">
              {formatRwf(activePrice)}
            </span>
            {activeCompareAt !== null && activeCompareAt > activePrice && (
              <span className="font-heading text-sm font-medium text-[var(--text-muted)] line-through">
                {formatRwf(activeCompareAt)}
              </span>
            )}
            <span
              className={`ml-auto inline-flex items-center gap-1 text-xs font-semibold ${
                activeAvailable ? 'text-emerald-600' : 'text-rose-600'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {activeAvailable ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>

          {/* Variants Selector */}
          {product.hasVariants && product.variants.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-primary)]">
                  Select Option
                </span>
                {selectedVariant && (
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    SKU: {selectedVariant.sku}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const isSelected = selectedVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariant(variant)}
                      className={`rounded-lg border px-3.5 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'border-[var(--brand-magenta)] bg-[var(--brand-magenta)]/10 font-semibold text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--brand-magenta)]/50'
                      }`}
                    >
                      <div>{variant.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {formatRwf(variant.priceRwf)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={!activeAvailable}
                onClick={async () => {
                  setCartFeedback(null);
                  try {
                    await onAddToCart(product, selectedVariant?.id ?? null);
                    setCartFeedback('Added to your shopping cart.');
                  } catch (err) {
                    setCartFeedback(
                      err instanceof Error ? err.message : 'Unable to add item to cart.',
                    );
                  }
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)] disabled:opacity-50"
              >
                <ShoppingCart className="h-4 w-4" />
                {activeAvailable ? 'Add to Cart' : 'Currently Unavailable'}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id, product)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
              >
                <Heart
                  className="h-5 w-5"
                  fill={isWishlisted ? '#B52E65' : 'none'}
                  stroke={isWishlisted ? '#B52E65' : 'currentColor'}
                />
              </button>
            </div>

            <button
              type="button"
              disabled={startingChat}
              onClick={() => void handleChatWithSeller()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)] disabled:opacity-50"
            >
              <MessageSquare className="h-4 w-4" />
              {startingChat
                ? 'Opening Conversation...'
                : product.seller.type === 'PLATFORM'
                  ? 'Chat with TRENDY'
                  : 'Chat with Seller'}
            </button>

            {chatError && (
              <p className="text-xs text-rose-600">{chatError}</p>
            )}
            {cartFeedback && (
              <p className="text-xs font-medium text-[var(--brand-magenta)]">
                {cartFeedback}{' '}
                <Link to="/cart" className="underline">
                  View Cart
                </Link>
              </p>
            )}
          </div>

          {/* Discreet Packaging Assurance */}
          <div className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-magenta)]" />
            <div>
              <p className="font-semibold text-[var(--text-primary)]">
                100% Discreet Packaging &amp; Billing
              </p>
              <p className="mt-0.5">
                Shipped in plain, unmarked packaging with confidential delivery across Rwanda.
              </p>
            </div>
          </div>

          {/* Full Description */}
          <div className="space-y-2 pt-2">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Product Description
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
              {product.description}
            </p>
          </div>
        </div>
      </div>

      <GuestInquiryModal
        open={guestModalOpen}
        onClose={() => setGuestModalOpen(false)}
        sellerId={product.seller.id}
        sellerName={
          product.seller.type === 'PLATFORM'
            ? 'TRENDY Official'
            : product.seller.storeName
        }
        productId={product.id}
        productName={product.name}
      />
    </div>
  );
}
