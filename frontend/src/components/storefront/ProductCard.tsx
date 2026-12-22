import { Heart, ShoppingCart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { StoreProduct } from '../../types/storefront';
import { formatRwf } from '../../utils/format';

interface ProductCardProps {
  product: StoreProduct;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onAddToCart?: (product: StoreProduct) => void;
}

const BADGE_STYLES: Record<NonNullable<StoreProduct['badge']>, string> = {
  'Best Seller': 'bg-[#B52E65] text-white',
  New: 'bg-[#15803D] text-white',
  'Top Rated': 'bg-[#9D174D] text-white',
  'Limited Stock': 'bg-[#C2255C] text-white',
};

export function ProductCard({
  product,
  isWishlisted = false,
  onToggleWishlist,
  onAddToCart,
}: ProductCardProps) {
  return (
    <article
      className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 hover:border-[var(--brand-magenta)]/60"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-surface-elevated)]">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
          />
        </Link>

        {product.badge && (
          <span
            className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide sm:top-3 sm:left-3 sm:px-2.5 sm:text-[11px] ${BADGE_STYLES[product.badge]}`}
          >
            {product.badge}
          </span>
        )}

        <button
          type="button"
          onClick={() => onToggleWishlist?.(product.id)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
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

        <div className="mt-1 flex items-center gap-1 text-[11px] text-[var(--text-muted)] sm:mt-1.5 sm:gap-1.5 sm:text-xs">
          <div className="flex items-center gap-0.5 text-amber-400" aria-label={`Rated ${product.rating} out of 5`}>
            {Array.from({ length: 5 }).map((_, idx) => (
              <Star
                key={idx}
                className="h-3 w-3 sm:h-3.5 sm:w-3.5"
                fill={idx < Math.round(product.rating) ? 'currentColor' : 'none'}
              />
            ))}
          </div>
          <span>({product.reviewCount})</span>
        </div>

        <p className="font-heading mt-1.5 text-sm font-bold text-[var(--text-primary)] sm:mt-2 sm:text-base">
          {formatRwf(product.priceRwf)}
        </p>

        <button
          type="button"
          onClick={() => onAddToCart?.(product)}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)] hover:bg-[var(--brand-magenta)] hover:text-white sm:mt-4 sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          Add to Cart
        </button>
      </div>
    </article>
  );
}
