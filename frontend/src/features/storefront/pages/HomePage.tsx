import { ArrowRight, Headphones, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CategoryCard } from '../../../components/storefront/CategoryCard';
import { ProductCard } from '../../../components/storefront/ProductCard';
import type { StoreProduct } from '../../../types/storefront';
import { HERO_SLIDES, STORE_CATEGORIES, STORE_PRODUCTS } from '../data/mockStorefront';

interface HomePageProps {
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: StoreProduct) => void;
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
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [collectionTab, setCollectionTab] = useState<'new' | 'best'>('new');

  const activeSlide = HERO_SLIDES[activeSlideIndex] ?? HERO_SLIDES[0];
  const featuredProducts = STORE_PRODUCTS.slice(0, 4);
  const tabProducts =
    collectionTab === 'new'
      ? STORE_PRODUCTS.filter((p) => p.isNewArrival).slice(0, 4)
      : STORE_PRODUCTS.filter((p) => p.isBestSeller).slice(0, 4);

  return (
    <div>
      {/* 1. Full-Bleed Editorial Hero Section (flush with navbar, no border radius) */}
      <section className="relative w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[#1B0B13] text-[#F3E9ED]">
        <img
          src={activeSlide.imageUrl}
          alt="TRENDY Editorial Collection"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#100A0D]/95 via-[#2B0C1B]/75 to-transparent" />

        <div className="relative z-10 mx-auto flex min-h-[360px] max-w-7xl flex-col justify-between px-4 py-8 sm:min-h-[420px] sm:px-6 sm:py-12">
          <div className="max-w-xl">
            <span className="inline-block rounded-full border border-[#B52E65]/60 bg-[#49152D]/60 px-3.5 py-1 text-[11px] font-semibold tracking-widest text-[#F3E9ED] uppercase">
              {activeSlide.eyebrow}
            </span>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              {activeSlide.titlePrefix}{' '}
              <span className="block text-[#D84B84]">{activeSlide.titleAccent}</span>
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#E3CED8] sm:text-base">
              {activeSlide.subtitle}
            </p>

            <div className="mt-6">
              <Link
                to={activeSlide.ctaHref}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
              >
                {activeSlide.ctaLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Slide Dots */}
          <div className="mt-6 flex items-center gap-2" role="tablist" aria-label="Hero slides">
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === activeSlideIndex}
                aria-label={`Show slide ${idx + 1}`}
                onClick={() => setActiveSlideIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === activeSlideIndex
                    ? 'w-6 bg-[var(--brand-magenta)]'
                    : 'w-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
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

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STORE_CATEGORIES.map((category) => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      </section>

      {/* 3. Featured Products */}
      <section aria-labelledby="featured-heading">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="featured-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
            Featured <span className="text-[var(--brand-magenta)]">Products</span>
          </h2>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--brand-magenta)]"
          >
            View All Products
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </section>

      {/* 4. New Arrivals & Best Sellers */}
      <section aria-labelledby="collections-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 id="collections-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
            New Arrivals &amp; <span className="text-[var(--brand-magenta)]">Best Sellers</span>
          </h2>

          <div
            className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1"
            role="tablist"
            aria-label="Product collections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={collectionTab === 'new'}
              onClick={() => setCollectionTab('new')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                collectionTab === 'new'
                  ? 'bg-[var(--brand-magenta)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              New Arrivals
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={collectionTab === 'best'}
              onClick={() => setCollectionTab('best')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                collectionTab === 'best'
                  ? 'bg-[var(--brand-magenta)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Best Sellers
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {tabProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </section>

      {/* 5. Privacy & Discreet-Shopping Trust Bar */}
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

      {/* 6. Promotional Banner */}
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
