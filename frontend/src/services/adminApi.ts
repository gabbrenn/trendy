import type {
  AdminDashboardSummary,
  AdminPaginatedUsers,
  AdminUserDetail,
  AdminUsersQuery,
} from '../types/admin';
import { apiClient } from './api';

function buildQueryString(query: AdminUsersQuery): string {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set('search', query.search.trim());
  if (query.status) params.set('status', query.status);
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const adminApi = {
  getDashboard: (accessToken: string) =>
    apiClient.get<AdminDashboardSummary>('/admin/dashboard', { accessToken }),

  listCustomers: (accessToken: string, query: AdminUsersQuery = {}) =>
    apiClient.get<AdminPaginatedUsers>(`/admin/customers${buildQueryString(query)}`, {
      accessToken,
    }),

  listSellers: (accessToken: string, query: AdminUsersQuery = {}) =>
    apiClient.get<AdminPaginatedUsers>(`/admin/sellers${buildQueryString(query)}`, {
      accessToken,
    }),

  getUserDetails: (accessToken: string, userId: string) =>
    apiClient.get<AdminUserDetail>(`/admin/users/${userId}`, { accessToken }),
};
