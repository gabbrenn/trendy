import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { resolveApiAssetUrl } from '../../../services/api';
import { catalogueApi } from '../../../services/catalogueApi';
import type {
  PaginatedProductsResponse,
  PublicCategory,
  PublicProduct,
  PublicProductsQuery,
} from '../../../types/catalogue';
import { formatRwf } from '../../../utils/format';

interface ShopPageProps {
  wishlistIds: string[];
  onToggleWishlist: (productId: string, product?: PublicProduct) => void;
  onAddToCart: (product: PublicProduct) => void;
}

export function ShopPage({
  wishlistIds,
  onToggleWishlist,
  onAddToCart,
}: ShopPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeCategory = searchParams.get('category') ?? '';
  const activeSearch =
    searchParams.get('search') ?? searchParams.get('q') ?? '';
  const activeMinPrice = searchParams.get('minPrice') ?? '';
  const activeMaxPrice = searchParams.get('maxPrice') ?? '';
  const activeInStock = searchParams.get('inStock') === 'true';
  const activeFeatured =
    searchParams.get('featured') === 'true' ||
    searchParams.get('collection') === 'featured';
  const activeSort =
    (searchParams.get('sort') as PublicProductsQuery['sort']) ?? 'newest';
  const activePage = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(activeSearch);
  const [minPriceInput, setMinPriceInput] = useState(activeMinPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(activeMaxPrice);

  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [data, setData] = useState<PaginatedProductsResponse<PublicProduct> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(activeSearch);
    setMinPriceInput(activeMinPrice);
    setMaxPriceInput(activeMaxPrice);
  }, [activeSearch, activeMinPrice, activeMaxPrice]);

  useEffect(() => {
    catalogueApi
      .listPublicCategories()
      .then(setCategories)
      .catch(() => {
        // Ignore category preload failure
      });
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await catalogueApi.listPublicProducts({
        category: activeCategory || undefined,
        search: activeSearch || undefined,
        minPrice: activeMinPrice ? Number(activeMinPrice) : undefined,
        maxPrice: activeMaxPrice ? Number(activeMaxPrice) : undefined,
        inStock: activeInStock || undefined,
        featured: activeFeatured || undefined,
        sort: activeSort,
        page: activePage,
        limit: 12,
      });
      setData(res);
    } catch {
      setError('Unable to load products right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [
    activeCategory,
    activeSearch,
    activeMinPrice,
    activeMaxPrice,
    activeInStock,
    activeFeatured,
    activeSort,
    activePage,
  ]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const updateParam = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    if (resetPage) next.delete('page');
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateParam({ search: searchInput.trim() || null });
  };

  const handlePriceApply = (e: FormEvent) => {
    e.preventDefault();
    updateParam({
      minPrice: minPriceInput.trim() || null,
      maxPrice: maxPriceInput.trim() || null,
    });
  };

  const clearAllFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Page Heading */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="text-xs font-semibold tracking-widest text-[var(--brand-magenta)] uppercase">
            TRENDY Catalogue
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Shop All Products
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Curated adult wellness, luxury lingerie, and discreet personal care delivered across Rwanda.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products, brands..."
            className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pr-4 pl-10 text-xs text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
          />
        </form>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* Sidebar Filters */}
        <aside className="space-y-6">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--text-primary)] uppercase">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
                Categories
              </h2>
              {(activeCategory || activeSearch || activeMinPrice || activeMaxPrice || activeInStock) && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="text-[11px] font-semibold text-[var(--brand-magenta)] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              <button
                type="button"
                onClick={() => updateParam({ category: null })}
                className={`block w-full rounded-md px-2.5 py-1.5 text-left font-medium transition-colors ${
                  !activeCategory
                    ? 'bg-[var(--brand-magenta)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                All Categories
              </button>

              {categories.map((parent) => {
                const parentActive = activeCategory === parent.slug || activeCategory === parent.id;
                return (
                  <div key={parent.id} className="space-y-1 pt-1">
                    <button
                      type="button"
                      onClick={() => updateParam({ category: parent.slug })}
                      className={`block w-full rounded-md px-2.5 py-1.5 text-left font-semibold transition-colors ${
                        parentActive
                          ? 'bg-[var(--brand-magenta)] text-white'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                      }`}
                    >
                      {parent.name}
                    </button>
                    {parent.children.length > 0 && (
                      <div className="space-y-0.5 pl-3">
                        {parent.children.map((child) => {
                          const childActive =
                            activeCategory === child.slug || activeCategory === child.id;
                          return (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => updateParam({ category: child.slug })}
                              className={`block w-full rounded-md px-2.5 py-1 text-left text-[11px] transition-colors ${
                                childActive
                                  ? 'bg-[var(--brand-magenta)]/15 font-semibold text-[var(--brand-magenta)]'
                                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {child.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Price Filter */}
          <form
            onSubmit={handlePriceApply}
            className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
          >
            <h2 className="text-xs font-bold tracking-wider text-[var(--text-primary)] uppercase">
              Price Range (RWF)
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
              <input
                type="number"
                min={0}
                placeholder="Max"
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
            >
              Apply Price
            </button>

            <label className="flex items-center gap-2 pt-1 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={activeInStock}
                onChange={(e) =>
                  updateParam({ inStock: e.target.checked ? 'true' : null })
                }
                className="accent-[var(--brand-magenta)]"
              />
              In stock only
            </label>
          </form>
        </aside>

        {/* Product Grid Area */}
        <div className="space-y-5">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-secondary)]">
              {pagination
                ? `Showing ${items.length} of ${pagination.total} product${pagination.total === 1 ? '' : 's'}`
                : 'Loading products...'}
            </p>

            <div className="flex items-center gap-2">
              <label htmlFor="shop-sort" className="text-xs text-[var(--text-secondary)]">
                Sort by:
              </label>
              <select
                id="shop-sort"
                value={activeSort}
                onChange={(e) => updateParam({ sort: e.target.value })}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
              >
                <option value="newest">Newest &amp; Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-72 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-16 text-center">
              <ShoppingBag className="h-10 w-10 text-[var(--text-muted)]" />
              <h2 className="mt-3 text-base font-semibold text-[var(--text-primary)]">
                No matching products found
              </h2>
              <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                Try clearing some filters or browsing another category.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-4 rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-magenta-hover)]"
              >
                View All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {items.map((product) => {
                const imageUrl = resolveApiAssetUrl(product.primaryImageUrl);
                const isWishlisted = wishlistIds.includes(product.id);
                const hasDiscount =
                  product.compareAtPriceRwf !== null &&
                  product.compareAtPriceRwf > product.basePriceRwf;

                return (
                  <article
                    key={product.id}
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
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-[#B52E65] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          Featured
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id, product)}
                        aria-label={
                          isWishlisted
                            ? `Remove ${product.name} from wishlist`
                            : `Save ${product.name} to wishlist`
                        }
                        className="absolute top-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
                      >
                        <Heart
                          className="h-4 w-4"
                          fill={isWishlisted ? '#B52E65' : 'none'}
                          stroke={isWishlisted ? '#B52E65' : 'currentColor'}
                        />
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-3.5 sm:p-4">
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                        <span className="truncate font-medium uppercase tracking-wide">
                          {product.category.name}
                        </span>
                        <span className="truncate">
                          {product.seller.type === 'PLATFORM'
                            ? 'TRENDY Official'
                            : product.seller.storeName}
                        </span>
                      </div>

                      <Link
                        to={`/products/${product.slug}`}
                        className="font-heading mt-1 line-clamp-1 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:text-[var(--brand-magenta)]"
                      >
                        {product.name}
                      </Link>

                      <div className="font-heading mt-2 flex items-baseline gap-2">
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
                        onClick={() => onAddToCart(product)}
                        className="mt-auto pt-3"
                      >
                        <span className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--brand-magenta)] hover:bg-[var(--brand-magenta)] hover:text-white disabled:opacity-50">
                          <ShoppingCart className="h-3.5 w-3.5" />
                          {product.isAvailable ? 'Add to Cart' : 'Out of Stock'}
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activePage <= 1}
                  onClick={() => updateParam({ page: String(activePage - 1) }, false)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-3 py-1.5 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={activePage >= pagination.totalPages}
                  onClick={() => updateParam({ page: String(activePage + 1) }, false)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-3 py-1.5 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
