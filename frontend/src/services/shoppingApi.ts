import type {
  CheckoutPreview,
  CreateOrderResponse,
  DeliveryAddressInput,
  GuestCartStorageItem,
  OrderStatus,
  OrderSummary,
  PaginatedOrdersResponse,
  ValidatedCartView,
} from '../types/shopping';
import { apiClient } from './api';

export const shoppingApi = {
  // Cart
  validateGuestCart: (items: GuestCartStorageItem[]) =>
    apiClient.post<ValidatedCartView>('/cart/validate', {
      items: items.map((i) => ({
        productId: i.productId,
        ...(i.variantId ? { variantId: i.variantId } : {}),
        quantity: i.quantity,
      })),
    }),

  getCart: (accessToken: string) =>
    apiClient.get<ValidatedCartView>('/cart', { accessToken }),

  addCartItem: (
    accessToken: string,
    payload: { productId: string; variantId?: string | null; quantity?: number },
  ) =>
    apiClient.post<ValidatedCartView>(
      '/cart/items',
      {
        productId: payload.productId,
        ...(payload.variantId ? { variantId: payload.variantId } : {}),
        quantity: payload.quantity ?? 1,
      },
      { accessToken },
    ),

  updateCartItem: (accessToken: string, itemId: string, quantity: number) =>
    apiClient.patch<ValidatedCartView>(
      `/cart/items/${itemId}`,
      { quantity },
      { accessToken },
    ),

  removeCartItem: (accessToken: string, itemId: string) =>
    apiClient.delete<ValidatedCartView>(`/cart/items/${itemId}`, { accessToken }),

  clearCart: (accessToken: string) =>
    apiClient.delete<ValidatedCartView>('/cart', { accessToken }),

  mergeGuestCart: (accessToken: string, items: GuestCartStorageItem[]) =>
    apiClient.post<{
      cart: ValidatedCartView;
      mergedCount: number;
      skippedCount: number;
    }>(
      '/cart/merge',
      {
        items: items.map((i) => ({
          productId: i.productId,
          ...(i.variantId ? { variantId: i.variantId } : {}),
          quantity: i.quantity,
        })),
      },
      { accessToken },
    ),

  // Checkout
  previewAuthenticatedCheckout: (accessToken: string) =>
    apiClient.post<CheckoutPreview>('/checkout/preview', undefined, {
      accessToken,
    }),

  previewGuestCheckout: (items: GuestCartStorageItem[]) =>
    apiClient.post<CheckoutPreview>('/checkout/preview/guest', {
      items: items.map((i) => ({
        productId: i.productId,
        ...(i.variantId ? { variantId: i.variantId } : {}),
        quantity: i.quantity,
      })),
    }),

  createOrder: (
    accessToken: string,
    payload: {
      idempotencyKey: string;
      addressId?: string;
      deliveryAddress?: DeliveryAddressInput;
      discreetPackaging?: boolean;
      discreetBilling?: boolean;
    },
  ) =>
    apiClient.post<CreateOrderResponse>('/checkout/orders', payload, {
      accessToken,
    }),

  createGuestOrder: (payload: {
    idempotencyKey: string;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    deliveryAddress: DeliveryAddressInput;
    items: GuestCartStorageItem[];
    discreetPackaging?: boolean;
    discreetBilling?: boolean;
  }) =>
    apiClient.post<CreateOrderResponse>('/checkout/orders/guest', {
      ...payload,
      items: payload.items.map((i) => ({
        productId: i.productId,
        ...(i.variantId ? { variantId: i.variantId } : {}),
        quantity: i.quantity,
      })),
    }),

  // Orders
  listMyOrders: (
    accessToken: string,
    query: { status?: OrderStatus; page?: number; limit?: number } = {},
  ) => {
    const qs = new URLSearchParams();
    if (query.status) qs.set('status', query.status);
    if (query.page) qs.set('page', String(query.page));
    if (query.limit) qs.set('limit', String(query.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiClient.get<PaginatedOrdersResponse>(`/orders${suffix}`, {
      accessToken,
    });
  },

  getMyOrder: (accessToken: string, orderId: string) =>
    apiClient.get<OrderSummary>(`/orders/${orderId}`, { accessToken }),
};
