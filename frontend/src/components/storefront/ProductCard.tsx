import { Heart, Package, ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveApiAssetUrl } from '../../services/api';
import type { PublicProduct } from '../../types/catalogue';
import { formatRwf } from '../../utils/format';

interface ProductCardProps {
  product: PublicProduct;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string, product?: PublicProduct) => void;
  onAddToCart?: (product: PublicProduct) => void;
}

export function ProductCard({
  product,
  isWishlisted = false,
  onToggleWishlist,
  onAddToCart,
}: ProductCardProps) {
  const imageUrl = resolveApiAssetUrl(product.primaryImageUrl);
  const hasDiscount =
    product.compareAtPriceRwf !== null &&
    product.compareAtPriceRwf > product.basePriceRwf;

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 hover:border-[var(--brand-magenta)]/60"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-surface-elevated)]">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[var(--text-muted)]">
              <Package className="h-10 w-10 opacity-40" />
            </div>
          )}
        </Link>

        {product.isFeatured && (
          <span className="absolute top-2 left-2 rounded-full bg-[#B52E65] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white sm:top-3 sm:left-3 sm:px-2.5 sm:text-[11px]">
            Featured
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist?.(product.id, product)}
          aria-label={
            isWishlisted
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className="absolute top-2 right-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)] sm:top-2.5 sm:right-2.5 sm:h-8 sm:w-8"
        >
          <Heart
            className="h-3.5 w-3.5 sm:h-4 sm:w-4"
            fill={isWishlisted ? '#B52E65' : 'none'}
            stroke={isWishlisted ? '#B52E65' : 'currentColor'}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <Link
          to={`/products/${product.slug}`}
          className="font-heading line-clamp-1 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--brand-magenta)] sm:text-sm"
        >
          {product.name}
        </Link>

        <p className="mt-1 truncate text-[11px] text-[var(--text-muted)] sm:mt-1.5 sm:text-xs">
          {product.category.name}
        </p>

        <div className="font-heading mt-1.5 flex items-baseline gap-2 sm:mt-2">
          <span className="text-sm font-bold text-[var(--text-primary)] sm:text-base">
            {formatRwf(product.basePriceRwf)}
          </span>
          {hasDiscount && product.compareAtPriceRwf && (
            <span className="text-xs font-medium text-[var(--text-muted)] line-through">
              {formatRwf(product.compareAtPriceRwf)}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!product.isAvailable}
          onClick={() => onAddToCart?.(product)}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)] hover:bg-[var(--brand-magenta)] hover:text-white disabled:opacity-50 sm:mt-4 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          {product.isAvailable ? 'Add to Cart' : 'Out of Stock'}
        </button>
      </div>
    </article>
  );
}
