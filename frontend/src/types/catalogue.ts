export type ProductStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'ARCHIVED';

export type SellerType = 'PLATFORM' | 'INDEPENDENT';
export type SellerStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export interface PublicCategoryChild {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  children: PublicCategoryChild[];
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  parent?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  _count?: {
    products: number;
    children: number;
  };
}

export interface ProductImageItem {
  id: string;
  mediaId?: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface PublicProductVariant {
  id: string;
  sku: string;
  title: string;
  size: string | null;
  color: string | null;
  attributes: Record<string, string | number | boolean> | null;
  priceRwf: number;
  compareAtPriceRwf: number | null;
  isAvailable: boolean;
}

export interface ManagedProductVariant extends PublicProductVariant {
  productId: string;
  sellerId: string;
  isActive: boolean;
  sortOrder: number;
}

export interface PublicProduct {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string;
  brand: string | null;
  basePriceRwf: number;
  compareAtPriceRwf: number | null;
  hasVariants: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: string | null;
  primaryImageUrl: string | null;
  category: {
    id: string;
    name: string;
    slug: string;
    parent: {
      id: string;
      name: string;
      slug: string;
    } | null;
  };
  seller: {
    id: string;
    storeName: string;
    slug: string;
    type: SellerType;
  };
  images: ProductImageItem[];
  variants: PublicProductVariant[];
}

export interface ManagedProduct {
  id: string;
  sellerId: string;
  categoryId: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string;
  brand: string | null;
  status: ProductStatus;
  basePriceRwf: number;
  compareAtPriceRwf: number | null;
  hasVariants: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  primaryImageUrl: string | null;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  seller: {
    id: string;
    storeName: string;
    slug: string;
    type: SellerType;
    status: SellerStatus;
  };
  reviewedBy?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  } | null;
  images: ProductImageItem[];
  variants: ManagedProductVariant[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedProductsResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface UpsertVariantPayload {
  id?: string;
  sku: string;
  title: string;
  size?: string;
  color?: string;
  attributes?: Record<string, string | number | boolean>;
  priceRwf: number;
  compareAtPriceRwf?: number | null;
  isActive?: boolean;
  isAvailable?: boolean;
  sortOrder?: number;
}

export interface CreateProductPayload {
  categoryId: string;
  name: string;
  shortDescription?: string;
  description: string;
  brand?: string;
  basePriceRwf: number;
  compareAtPriceRwf?: number | null;
  hasVariants?: boolean;
  isAvailable?: boolean;
  isFeatured?: boolean;
  publishImmediately?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  variants?: UpsertVariantPayload[];
}

export interface UpdateProductPayload {
  categoryId?: string;
  name?: string;
  shortDescription?: string | null;
  description?: string;
  brand?: string | null;
  basePriceRwf?: number;
  compareAtPriceRwf?: number | null;
  hasVariants?: boolean;
  isAvailable?: boolean;
  isFeatured?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  variants?: UpsertVariantPayload[];
}

export interface PublicProductsQuery {
  search?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  featured?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
  page?: number;
  limit?: number;
}

export interface SellerProductsQuery {
  search?: string;
  status?: ProductStatus | '';
  categoryId?: string;
  page?: number;
  limit?: number;
}

export interface AdminProductsQuery extends SellerProductsQuery {
  sellerId?: string;
  sellerType?: SellerType | '';
}

export interface CreateCategoryPayload {
  name: string;
  slug?: string;
  description?: string;
  parentId?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}
