import {
  AlertCircle,
  ArrowRight,
  Headphones,
  Package,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoryCard } from '../../../components/storefront/CategoryCard';
import { ProductCard } from '../../../components/storefront/ProductCard';
import { catalogueApi } from '../../../services/catalogueApi';
import type { PublicCategory, PublicProduct } from '../../../types/catalogue';

interface HomePageProps {
  wishlistIds: string[];
  onToggleWishlist: (productId: string, product?: PublicProduct) => void;
  onAddToCart: (product: PublicProduct) => void;
}

const TRUST_ITEMS = [
  {
    icon: PackageCheck,
    title: 'Discreet Delivery',
    subtitle: 'Privacy in every order',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Shopping',
    subtitle: 'Your data is safe',
  },
  {
    icon: Truck,
    title: 'Fast Delivery',
    subtitle: 'Across Rwanda',
  },
  {
    icon: Headphones,
    title: 'Dedicated Support',
    subtitle: "We're here to help",
  },
];

export function HomePage({ wishlistIds, onToggleWishlist, onAddToCart }: HomePageProps) {
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError(null);
    try {
      const data = await catalogueApi.listPublicCategories();
      setCategories(data);
    } catch {
      setCategoriesError('Unable to load categories right now.');
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const res = await catalogueApi.listPublicProducts({
        limit: 8,
        inStock: true,
        sort: 'newest',
      });
      setProducts(res.items);
    } catch {
      setProductsError('Unable to load products right now.');
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
    void loadProducts();
  }, [loadCategories, loadProducts]);

  return (
    <div>
      {/* 1. Full-Bleed Editorial Hero Section (flush with navbar, no border radius) */}
      <section className="relative w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[#1B0B13] text-[#F3E9ED]">
        <img
          src="/images/Luxury%20Lingerie%20on%20Burgundy%20Satin%20hero.png"
          alt="TRENDY Editorial Collection"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#100A0D]/95 via-[#2B0C1B]/75 to-transparent" />

        <div className="relative z-10 mx-auto flex min-h-[360px] max-w-7xl flex-col justify-center px-4 py-8 sm:min-h-[420px] sm:px-6 sm:py-12">
          <div className="max-w-xl">
            <span className="inline-block rounded-full border border-[#B52E65]/60 bg-[#49152D]/60 px-3.5 py-1 text-[11px] font-semibold tracking-widest text-[#F3E9ED] uppercase">
              YOUR PRIVATE SHOPPING DESTINATION
            </span>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Feel Good. Have Fun.{' '}
              <span className="block text-[#D84B84]">Your Secret.</span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#E3CED8] sm:text-base">
              Discover premium adult products designed for confidence, pleasure and well-being.
            </p>

            <div className="mt-6">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
              >
                Shop Now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 sm:py-10">
        {/* 2. Shop by Category */}
        <section aria-labelledby="categories-heading">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id="categories-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
              Shop by <span className="text-[var(--brand-magenta)]">Category</span>
            </h2>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--brand-magenta)]"
            >
              Explore All Categories
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {categoriesLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[16/10] animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
              ))}
            </div>
          ) : categoriesError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-4 text-xs text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-[var(--brand-magenta)]" />
                {categoriesError}
              </span>
              <button
                type="button"
                onClick={() => void loadCategories()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold text-[var(--text-primary)] hover:border-[var(--brand-magenta)]"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          ) : categories.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-6 text-center text-xs text-[var(--text-muted)]">
              No categories available yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {categories.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          )}
        </section>

        {/* 3. Explore the Collection */}
        <section aria-labelledby="collection-heading">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id="collection-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
              Explore the <span className="text-[var(--brand-magenta)]">Collection</span>
            </h2>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--brand-magenta)]"
            >
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {productsLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-[3/4] animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
              ))}
            </div>
          ) : productsError ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center">
              <AlertCircle className="h-8 w-8 text-[var(--brand-magenta)]" />
              <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                {productsError}
              </p>
              <button
                type="button"
                onClick={() => void loadProducts()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-magenta-hover)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try Again
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-12 text-center">
              <Package className="h-10 w-10 text-[var(--text-muted)] opacity-50" />
              <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                No products available yet
              </h3>
              <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                Check back soon or browse the shop for newly published items.
              </p>
              <Link
                to="/shop"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-magenta-hover)]"
              >
                Go to Shop
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>
          )}
        </section>

        {/* 4. Privacy & Discreet-Shopping Trust Bar */}
        <section
          aria-label="Privacy and delivery guarantees"
          className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          {TRUST_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-center gap-3.5 px-5 py-4">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-elevated)] text-[var(--brand-magenta)]">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</h3>
                  <p className="text-xs text-[var(--text-muted)]">{item.subtitle}</p>
                </div>
              </div>
            );
          })}
        </section>

        {/* 5. Promotional Banner */}
        <section className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#1A0710] text-white">
          <div className="pointer-events-none absolute inset-y-0 right-0 w-full sm:w-[58%]">
            <img
              src="/images/Burgundy%20Satin%20Lingerie%20Glamour.png"
              alt="Enhance Your Confidence with TRENDY"
              className="h-full w-full object-cover object-[center_35%]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1A0710] via-[#1A0710]/65 to-transparent" />
          </div>
          <div className="relative z-10 flex min-h-[150px] flex-col items-start justify-between gap-5 px-6 py-8 sm:flex-row sm:items-center sm:justify-start sm:gap-10 sm:px-10">
            <div>
              <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                Enhance Your Confidence{' '}
                <span className="block">
                  with <span className="text-[#E35D94]">TRENDY</span>
                </span>
              </h2>
              <p className="mt-1.5 text-xs text-[#E4CFD9] sm:text-sm">
                Premium quality. Affordable prices.
              </p>
            </div>

            <Link
              to="/shop"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
            >
              Shop Now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
