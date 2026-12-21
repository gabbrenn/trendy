import type { AuthResponse, AuthUser, LoginPayload, RegisterPayload } from '../types/auth';
import { apiClient } from './api';

export const authApi = {
  register: (payload: RegisterPayload) =>
    apiClient.post<AuthResponse>('/auth/register', payload),

  login: (payload: LoginPayload) =>
    apiClient.post<AuthResponse>('/auth/login', payload),

  refresh: () =>
    apiClient.post<AuthResponse>('/auth/refresh'),

  logout: () =>
    apiClient.post<{ message: string }>('/auth/logout'),

  getMe: (accessToken: string) =>
    apiClient.get<AuthUser>('/auth/me', { accessToken }),

  requestEmailVerification: (accessToken: string, email?: string) =>
    apiClient.post<{ message: string }>(
      '/auth/verify-email/request',
      email ? { email } : {},
      { accessToken },
    ),

  confirmEmailVerification: (token: string) =>
    apiClient.post<{ message: string }>('/auth/verify-email/confirm', { token }),

  requestPhoneVerification: (accessToken: string, phone?: string) =>
    apiClient.post<{ message: string; providerConfigured: boolean }>(
      '/auth/verify-phone/request',
      phone ? { phone } : {},
      { accessToken },
    ),

  confirmPhoneVerification: (accessToken: string, code: string, phone?: string) =>
    apiClient.post<{ message: string }>(
      '/auth/verify-phone/confirm',
      { code, ...(phone ? { phone } : {}) },
      { accessToken },
    ),

  forgotPassword: (identifier: string) =>
    apiClient.post<{ message: string }>('/auth/forgot-password', { identifier }),

  resetPassword: (token: string, newPassword: string) =>
    apiClient.post<{ message: string }>('/auth/reset-password', { token, newPassword }),
};
