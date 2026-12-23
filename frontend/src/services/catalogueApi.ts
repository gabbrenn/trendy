import type {
  AdminCategory,
  AdminProductsQuery,
  CreateCategoryPayload,
  CreateProductPayload,
  ManagedProduct,
  PaginatedProductsResponse,
  PublicCategory,
  PublicProduct,
  PublicProductsQuery,
  SellerProductsQuery,
  UpdateCategoryPayload,
  UpdateProductPayload,
} from '../types/catalogue';
import { apiClient } from './api';

function buildPublicQuery(query: PublicProductsQuery): string {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set('search', query.search.trim());
  if (query.category?.trim()) params.set('category', query.category.trim());
  if (query.minPrice !== undefined) params.set('minPrice', String(query.minPrice));
  if (query.maxPrice !== undefined) params.set('maxPrice', String(query.maxPrice));
  if (query.inStock) params.set('inStock', 'true');
  if (query.featured) params.set('featured', 'true');
  if (query.sort) params.set('sort', query.sort);
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function buildManagedQuery(query: AdminProductsQuery | SellerProductsQuery): string {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set('search', query.search.trim());
  if (query.status) params.set('status', query.status);
  if (query.categoryId) params.set('categoryId', query.categoryId);
  if ('sellerId' in query && query.sellerId) params.set('sellerId', query.sellerId);
  if ('sellerType' in query && query.sellerType) params.set('sellerType', query.sellerType);
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const catalogueApi = {
  // Public Storefront
  listPublicCategories: () => apiClient.get<PublicCategory[]>('/catalogue/categories'),

  listPublicProducts: (query: PublicProductsQuery = {}) =>
    apiClient.get<PaginatedProductsResponse<PublicProduct>>(
      `/catalogue/products${buildPublicQuery(query)}`,
    ),

  getPublicProduct: (slugOrId: string) =>
    apiClient.get<PublicProduct>(`/catalogue/products/${encodeURIComponent(slugOrId)}`),

  // Independent Seller
  listSellerProducts: (accessToken: string, query: SellerProductsQuery = {}) =>
    apiClient.get<PaginatedProductsResponse<ManagedProduct>>(
      `/seller/products${buildManagedQuery(query)}`,
      { accessToken },
    ),

  getSellerProduct: (accessToken: string, productId: string) =>
    apiClient.get<ManagedProduct>(`/seller/products/${productId}`, { accessToken }),

  createSellerProduct: (accessToken: string, payload: CreateProductPayload) =>
    apiClient.post<ManagedProduct>('/seller/products', payload, { accessToken }),

  updateSellerProduct: (
    accessToken: string,
    productId: string,
    payload: UpdateProductPayload,
  ) => apiClient.patch<ManagedProduct>(`/seller/products/${productId}`, payload, { accessToken }),

  submitSellerProduct: (accessToken: string, productId: string) =>
    apiClient.post<ManagedProduct>(`/seller/products/${productId}/submit`, undefined, {
      accessToken,
    }),

  archiveSellerProduct: (accessToken: string, productId: string) =>
    apiClient.post<ManagedProduct>(`/seller/products/${productId}/archive`, undefined, {
      accessToken,
    }),

  uploadSellerProductImage: (
    accessToken: string,
    productId: string,
    file: File,
    altText?: string,
    isPrimary?: boolean,
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    if (altText?.trim()) formData.append('altText', altText.trim());
    if (isPrimary) formData.append('isPrimary', 'true');
    return apiClient.post<ManagedProduct>(`/seller/products/${productId}/images`, formData, {
      accessToken,
    });
  },

  setPrimarySellerProductImage: (accessToken: string, productId: string, imageId: string) =>
    apiClient.patch<ManagedProduct>(
      `/seller/products/${productId}/images/${imageId}/primary`,
      undefined,
      { accessToken },
    ),

  deleteSellerProductImage: (accessToken: string, productId: string, imageId: string) =>
    apiClient.delete<ManagedProduct>(`/seller/products/${productId}/images/${imageId}`, {
      accessToken,
    }),

  // Platform Admin
  listAdminProducts: (accessToken: string, query: AdminProductsQuery = {}) =>
    apiClient.get<PaginatedProductsResponse<ManagedProduct>>(
      `/admin/catalogue/products${buildManagedQuery(query)}`,
      { accessToken },
    ),

  getAdminProduct: (accessToken: string, productId: string) =>
    apiClient.get<ManagedProduct>(`/admin/catalogue/products/${productId}`, { accessToken }),

  createPlatformProduct: (accessToken: string, payload: CreateProductPayload) =>
    apiClient.post<ManagedProduct>('/admin/catalogue/products', payload, { accessToken }),

  updatePlatformProduct: (
    accessToken: string,
    productId: string,
    payload: UpdateProductPayload,
  ) =>
    apiClient.patch<ManagedProduct>(`/admin/catalogue/products/${productId}`, payload, {
      accessToken,
    }),

  uploadAdminProductImage: (
    accessToken: string,
    productId: string,
    file: File,
    altText?: string,
    isPrimary?: boolean,
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    if (altText?.trim()) formData.append('altText', altText.trim());
    if (isPrimary) formData.append('isPrimary', 'true');
    return apiClient.post<ManagedProduct>(
      `/admin/catalogue/products/${productId}/images`,
      formData,
      { accessToken },
    );
  },

  setPrimaryAdminProductImage: (accessToken: string, productId: string, imageId: string) =>
    apiClient.patch<ManagedProduct>(
      `/admin/catalogue/products/${productId}/images/${imageId}/primary`,
      undefined,
      { accessToken },
    ),

  deleteAdminProductImage: (accessToken: string, productId: string, imageId: string) =>
    apiClient.delete<ManagedProduct>(
      `/admin/catalogue/products/${productId}/images/${imageId}`,
      { accessToken },
    ),

  approveProduct: (accessToken: string, productId: string) =>
    apiClient.post<ManagedProduct>(
      `/admin/catalogue/products/${productId}/approve`,
      undefined,
      { accessToken },
    ),

  rejectProduct: (accessToken: string, productId: string, rejectionReason: string) =>
    apiClient.post<ManagedProduct>(
      `/admin/catalogue/products/${productId}/reject`,
      { rejectionReason },
      { accessToken },
    ),

  suspendProduct: (accessToken: string, productId: string, reason?: string) =>
    apiClient.post<ManagedProduct>(
      `/admin/catalogue/products/${productId}/suspend`,
      reason ? { reason } : undefined,
      { accessToken },
    ),

  archiveAdminProduct: (accessToken: string, productId: string) =>
    apiClient.post<ManagedProduct>(
      `/admin/catalogue/products/${productId}/archive`,
      undefined,
      { accessToken },
    ),

  listAdminCategories: (accessToken: string) =>
    apiClient.get<AdminCategory[]>('/admin/catalogue/categories', { accessToken }),

  createCategory: (accessToken: string, payload: CreateCategoryPayload) =>
    apiClient.post<AdminCategory>('/admin/catalogue/categories', payload, { accessToken }),

  updateCategory: (
    accessToken: string,
    categoryId: string,
    payload: UpdateCategoryPayload,
  ) =>
    apiClient.patch<AdminCategory>(`/admin/catalogue/categories/${categoryId}`, payload, {
      accessToken,
    }),

  deleteCategory: (accessToken: string, categoryId: string) =>
    apiClient.delete<{ message: string }>(`/admin/catalogue/categories/${categoryId}`, {
      accessToken,
    }),

  uploadCategoryImage: (accessToken: string, categoryId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<AdminCategory>(
      `/admin/catalogue/categories/${categoryId}/image`,
      formData,
      { accessToken },
    );
  },

  deleteCategoryImage: (accessToken: string, categoryId: string) =>
    apiClient.delete<AdminCategory>(`/admin/catalogue/categories/${categoryId}/image`, {
      accessToken,
    }),
};
