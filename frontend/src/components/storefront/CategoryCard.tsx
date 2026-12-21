import { ArrowRight, Droplet, Eye, Heart, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { StoreCategory } from '../../types/storefront';

interface CategoryCardProps {
  category: StoreCategory;
}

const ICONS = {
  heart: Heart,
  sparkles: Sparkles,
  droplet: Droplet,
  eye: Eye,
};

export function CategoryCard({ category }: CategoryCardProps) {
  const Icon = ICONS[category.iconKey];

  return (
    <Link
      to={`/shop?category=${encodeURIComponent(category.slug)}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 hover:border-[var(--brand-magenta)]/60"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="aspect-[16/10] overflow-hidden bg-[var(--bg-surface-elevated)]">
        <img
          src={category.imageUrl}
          alt={category.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          loading="lazy"
        />
      </div>

      <div className="flex items-center gap-2 p-2.5 sm:gap-3 sm:p-4">
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-elevated)] text-[var(--brand-magenta)] sm:h-9 sm:w-9">
          <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </span>

        <div className="min-w-0">
          <h3 className="truncate text-xs font-semibold text-[var(--text-primary)] sm:text-sm">
            {category.name}
          </h3>
          <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-[var(--text-secondary)] transition-colors group-hover:text-[var(--brand-magenta)] sm:text-xs">
            <span className="truncate">
              Explore<span className="hidden sm:inline"> Collection</span>
            </span>
            <ArrowRight className="h-3 w-3 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
