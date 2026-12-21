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

      <div className="flex items-center gap-3 p-4">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-elevated)] text-[var(--brand-magenta)]">
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-[var(--text-primary)]">
            {category.name}
          </h3>
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] transition-colors group-hover:text-[var(--brand-magenta)]">
            Explore Collection
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
