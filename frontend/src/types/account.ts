import type { AccountStatus, AgeVerificationStatus, UserRole } from './auth';

export interface CustomerProfile {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  ageVerificationStatus: AgeVerificationStatus;
  avatarUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UpdateProfilePayload {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
}

export interface CustomerAddress {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  country: string;
  province: string;
  district: string;
  sector: string | null;
  streetAddress: string;
  deliveryInstructions: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressPayload {
  label: string;
  recipientName: string;
  phone: string;
  country?: string;
  province: string;
  district: string;
  sector?: string;
  streetAddress: string;
  deliveryInstructions?: string;
  isDefault?: boolean;
}

export interface CustomerPreference {
  id: string;
  userId: string;
  preferredLanguage: 'en' | 'fr' | 'rw' | string;
  currency: 'RWF' | 'USD' | string;
  discreetPackaging: boolean;
  discreetBilling: boolean;
  emailNotifications: boolean;
  smsNotifications: boolean;
  marketingOptIn: boolean;
  updatedAt: string;
}

export type UpdatePreferencesPayload = Partial<
  Omit<CustomerPreference, 'id' | 'userId' | 'updatedAt'>
>;

export interface WishlistItem {
  id: string;
  wishlistId: string;
  productId: string;
  productSlug: string | null;
  productName: string;
  productImageUrl: string | null;
  categoryName: string | null;
  priceRwf: number | null;
  createdAt: string;
}

export interface WishlistResponse {
  id: string;
  items: WishlistItem[];
}

export interface AddWishlistItemPayload {
  productId: string;
  productSlug?: string;
  productName: string;
  productImageUrl?: string;
  categoryName?: string;
  priceRwf?: number;
}

export interface AccountDashboardData {
  profile: CustomerProfile;
  preferences: CustomerPreference;
  defaultAddress: CustomerAddress | null;
  counts: {
    addresses: number;
    wishlist: number;
    activeSessions: number;
  };
}

export interface ActiveSession {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
