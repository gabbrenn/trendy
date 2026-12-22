import type {
  AdminSellerApplicationItem,
  AdminSellerApplicationsListResponse,
  SellerApplication,
  SellerApplicationStatus,
  SellerDashboardResponse,
  SellerOnboardingStatusResponse,
  SubmitSellerApplicationPayload,
} from '../types/seller';
import { apiClient } from './api';

export const sellerApi = {
  getMyOnboardingStatus: (accessToken: string) =>
    apiClient.get<SellerOnboardingStatusResponse>('/seller-onboarding/me', { accessToken }),

  submitApplication: (accessToken: string, payload: SubmitSellerApplicationPayload) =>
    apiClient.post<SellerApplication>('/seller-onboarding/apply', payload, { accessToken }),

  resubmitApplication: (
    accessToken: string,
    applicationId: string,
    payload: SubmitSellerApplicationPayload,
  ) =>
    apiClient.patch<SellerApplication>(
      `/seller-onboarding/${applicationId}/resubmit`,
      payload,
      { accessToken },
    ),

  getSellerDashboard: (accessToken: string) =>
    apiClient.get<SellerDashboardResponse>('/seller/dashboard', { accessToken }),

  listApplicationsForAdmin: (
    accessToken: string,
    query: { search?: string; status?: SellerApplicationStatus | ''; page?: number; limit?: number } = {},
  ) => {
    const params = new URLSearchParams();
    if (query.search?.trim()) params.set('search', query.search.trim());
    if (query.status) params.set('status', query.status);
    if (query.page) params.set('page', String(query.page));
    if (query.limit) params.set('limit', String(query.limit));
    const qs = params.toString();
    return apiClient.get<AdminSellerApplicationsListResponse>(
      `/admin/seller-applications${qs ? `?${qs}` : ''}`,
      { accessToken },
    );
  },

  getApplicationForAdmin: (accessToken: string, applicationId: string) =>
    apiClient.get<AdminSellerApplicationItem>(`/admin/seller-applications/${applicationId}`, {
      accessToken,
    }),

  approveApplication: (accessToken: string, applicationId: string) =>
    apiClient.post<AdminSellerApplicationItem>(
      `/admin/seller-applications/${applicationId}/approve`,
      undefined,
      { accessToken },
    ),

  rejectApplication: (accessToken: string, applicationId: string, rejectionReason: string) =>
    apiClient.post<AdminSellerApplicationItem>(
      `/admin/seller-applications/${applicationId}/reject`,
      { rejectionReason },
      { accessToken },
    ),
};
