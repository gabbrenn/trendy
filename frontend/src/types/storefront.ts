export type ThemeMode = 'light' | 'dark';

export interface StoreCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  iconKey: 'heart' | 'sparkles' | 'droplet' | 'eye';
}

export type ProductBadge = 'Best Seller' | 'New' | 'Top Rated' | 'Limited Stock';

export interface StoreProduct {
  id: string;
  slug: string;
  name: string;
  categorySlug: string;
  categoryName: string;
  priceRwf: number;
  rating: number;
  reviewCount: number;
  badge?: ProductBadge;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  imageUrl: string;
  shortDescription: string;
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  titlePrefix: string;
  titleAccent: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
}
