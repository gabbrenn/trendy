export type OrderStatus = 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED';
export type PaymentStatus =
  | 'UNPAID'
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED';

export interface GuestCartStorageItem {
  productId: string;
  variantId: string | null;
  quantity: number;
}

export interface CartItemView {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  unitPriceRwf: number;
  lineTotalRwf: number;
  isPurchasable: boolean;
  unavailableReason: string | null;
  product: {
    id: string;
    name: string;
    slug: string;
    primaryImageUrl: string | null;
    hasVariants: boolean;
    isAvailable: boolean;
  } | null;
  variant: {
    id: string;
    title: string;
    sku: string;
    isAvailable: boolean;
  } | null;
  seller: {
    id: string;
    storeName: string;
    slug: string;
    type: 'PLATFORM' | 'INDEPENDENT';
  } | null;
}

export interface ValidatedCartView {
  items: CartItemView[];
  itemCount: number;
  subtotalRwf: number;
  hasUnavailableItems: boolean;
}

export interface CheckoutSellerGroup {
  sellerId: string;
  storeName: string;
  sellerType: 'PLATFORM' | 'INDEPENDENT';
  subtotalRwf: number;
  items: CartItemView[];
}

export interface CheckoutPreview {
  cart: ValidatedCartView;
  sellerGroups: CheckoutSellerGroup[];
  subtotalRwf: number;
  deliveryFeeRwf: number;
  deliveryFeeConfigured: boolean;
  discountRwf: number;
  totalRwf: number;
  currency: string;
  canPlaceOrder: boolean;
}

export interface DeliveryAddressInput {
  recipientName: string;
  phone: string;
  country?: string;
  province: string;
  district: string;
  sector?: string;
  streetAddress: string;
  deliveryInstructions?: string;
}

export interface OrderItemView {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  productSlug: string;
  variantTitle: string | null;
  sku: string | null;
  imageUrl: string | null;
  unitPriceRwf: number;
  quantity: number;
  lineTotalRwf: number;
}

export interface SellerOrderView {
  id: string;
  sellerId: string;
  sellerType: 'PLATFORM' | 'INDEPENDENT';
  sellerName: string;
  subtotalRwf: number;
  status: OrderStatus;
  items: OrderItemView[];
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  currency: string;
  subtotalRwf: number;
  deliveryFeeRwf: number;
  deliveryFeeConfigured: boolean;
  discountRwf: number;
  totalRwf: number;
  discreetPackaging: boolean;
  discreetBilling: boolean;
  deliveryAddress: {
    recipientName: string;
    phone: string;
    country: string;
    province: string;
    district: string;
    sector: string | null;
    streetAddress: string;
    deliveryInstructions: string | null;
  };
  createdAt: string;
  sellerOrders: SellerOrderView[];
}

export interface CreateOrderResponse {
  order: OrderSummary;
  deduplicated: boolean;
}

export interface PaginatedOrdersResponse {
  items: OrderSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
