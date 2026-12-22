import type {
  AccountDashboardData,
  ActiveSession,
  AddWishlistItemPayload,
  AddressPayload,
  ChangePasswordPayload,
  CustomerAddress,
  CustomerPreference,
  CustomerProfile,
  UpdatePreferencesPayload,
  UpdateProfilePayload,
  WishlistItem,
  WishlistResponse,
} from '../types/account';
import { apiClient } from './api';

export const accountApi = {
  getDashboard: (accessToken: string) =>
    apiClient.get<AccountDashboardData>('/account/dashboard', { accessToken }),

  getProfile: (accessToken: string) =>
    apiClient.get<CustomerProfile>('/account/profile', { accessToken }),

  updateProfile: (accessToken: string, payload: UpdateProfilePayload) =>
    apiClient.patch<CustomerProfile>('/account/profile', payload, { accessToken }),

  uploadAvatar: (accessToken: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<CustomerProfile>('/account/profile/avatar', formData, { accessToken });
  },

  removeAvatar: (accessToken: string) =>
    apiClient.delete<CustomerProfile>('/account/profile/avatar', { accessToken }),

  listAddresses: (accessToken: string) =>
    apiClient.get<CustomerAddress[]>('/account/addresses', { accessToken }),

  createAddress: (accessToken: string, payload: AddressPayload) =>
    apiClient.post<CustomerAddress>('/account/addresses', payload, { accessToken }),

  updateAddress: (accessToken: string, addressId: string, payload: Partial<AddressPayload>) =>
    apiClient.patch<CustomerAddress>(`/account/addresses/${addressId}`, payload, { accessToken }),

  setDefaultAddress: (accessToken: string, addressId: string) =>
    apiClient.patch<CustomerAddress>(`/account/addresses/${addressId}/default`, undefined, {
      accessToken,
    }),

  deleteAddress: (accessToken: string, addressId: string) =>
    apiClient.delete<{ message: string }>(`/account/addresses/${addressId}`, { accessToken }),

  getPreferences: (accessToken: string) =>
    apiClient.get<CustomerPreference>('/account/preferences', { accessToken }),

  updatePreferences: (accessToken: string, payload: UpdatePreferencesPayload) =>
    apiClient.patch<CustomerPreference>('/account/preferences', payload, { accessToken }),

  getWishlist: (accessToken: string) =>
    apiClient.get<WishlistResponse>('/account/wishlist', { accessToken }),

  addToWishlist: (accessToken: string, payload: AddWishlistItemPayload) =>
    apiClient.post<WishlistItem>('/account/wishlist', payload, { accessToken }),

  removeFromWishlist: (accessToken: string, productId: string) =>
    apiClient.delete<{ message: string }>(`/account/wishlist/${encodeURIComponent(productId)}`, {
      accessToken,
    }),

  listActiveSessions: (accessToken: string) =>
    apiClient.get<ActiveSession[]>('/account/security/sessions', { accessToken }),

  revokeSession: (accessToken: string, sessionId: string) =>
    apiClient.delete<{ message: string }>(`/account/security/sessions/${sessionId}`, {
      accessToken,
    }),

  revokeOtherSessions: (accessToken: string) =>
    apiClient.post<{ message: string; revokedCount: number }>(
      '/account/security/sessions/revoke-others',
      undefined,
      { accessToken },
    ),

  changePassword: (accessToken: string, payload: ChangePasswordPayload) =>
    apiClient.post<{ message: string }>('/account/security/change-password', payload, {
      accessToken,
    }),
};
