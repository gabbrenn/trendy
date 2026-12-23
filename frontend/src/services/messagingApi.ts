import type {
  ChatMessage,
  ConversationSummary,
  GuestRecoveryRedeemResponse,
  GuestStartResponse,
  MessageReportItem,
  MessageReportStatus,
  PaginatedConversationsResponse,
  PaginatedMessagesResponse,
  PublicStoreProfile,
} from '../types/messaging';
import { apiClient } from './api';

const GUEST_TOKENS_STORAGE_KEY = 'trendy_guest_message_tokens';

export interface StoredGuestSession {
  conversationId: string;
  guestToken: string;
  title: string;
  createdAt: string;
}

export function getStoredGuestSessions(): StoredGuestSession[] {
  try {
    const raw = localStorage.getItem(GUEST_TOKENS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredGuestSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStoredGuestSession(session: StoredGuestSession): void {
  const existing = getStoredGuestSessions().filter(
    (s) => s.conversationId !== session.conversationId,
  );
  localStorage.setItem(
    GUEST_TOKENS_STORAGE_KEY,
    JSON.stringify([session, ...existing].slice(0, 15)),
  );
}

function buildConversationQuery(params: {
  archived?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}): string {
  const qs = new URLSearchParams();
  if (params.archived !== undefined) qs.set('archived', String(params.archived));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  const s = qs.toString();
  return s ? `?${s}` : '';
}

function buildMessagesQuery(cursor?: string | null, limit = 30): string {
  const qs = new URLSearchParams();
  if (cursor) qs.set('cursor', cursor);
  qs.set('limit', String(limit));
  return `?${qs.toString()}`;
}

export const messagingApi = {
  // Public Store
  getPublicStoreProfile: (slug: string) =>
    apiClient.get<PublicStoreProfile>(`/stores/${encodeURIComponent(slug)}`),

  // Customer / Buyer
  startMarketplaceConversation: (
    accessToken: string,
    payload: { productId?: string; sellerId?: string; initialMessage?: string },
  ) =>
    apiClient.post<ConversationSummary>('/messages/marketplace/start', payload, {
      accessToken,
    }),

  listCustomerConversations: (
    accessToken: string,
    query: { archived?: boolean; search?: string; page?: number; limit?: number } = {},
  ) =>
    apiClient.get<PaginatedConversationsResponse>(
      `/messages/marketplace${buildConversationQuery(query)}`,
      { accessToken },
    ),

  getCustomerUnreadCount: (accessToken: string) =>
    apiClient.get<{ unreadCount: number }>('/messages/marketplace/unread-count', {
      accessToken,
    }),

  claimGuestConversations: (accessToken: string) =>
    apiClient.post<{ claimedCount: number }>(
      '/messages/marketplace/claim-guest',
      undefined,
      { accessToken },
    ),

  getCustomerConversation: (accessToken: string, conversationId: string) =>
    apiClient.get<ConversationSummary>(`/messages/conversations/${conversationId}`, {
      accessToken,
    }),

  getCustomerMessages: (
    accessToken: string,
    conversationId: string,
    cursor?: string | null,
  ) =>
    apiClient.get<PaginatedMessagesResponse>(
      `/messages/conversations/${conversationId}/messages${buildMessagesQuery(cursor)}`,
      { accessToken },
    ),

  sendCustomerMessage: (
    accessToken: string,
    conversationId: string,
    body: string,
    attachmentMediaIds?: string[],
  ) =>
    apiClient.post<ChatMessage>(
      `/messages/conversations/${conversationId}/messages`,
      { body, ...(attachmentMediaIds?.length ? { attachmentMediaIds } : {}) },
      { accessToken },
    ),

  markCustomerRead: (accessToken: string, conversationId: string) =>
    apiClient.post<{ readAt: string }>(
      `/messages/conversations/${conversationId}/read`,
      undefined,
      { accessToken },
    ),

  archiveCustomerConversation: (
    accessToken: string,
    conversationId: string,
    archived: boolean,
  ) =>
    apiClient.patch<{ archived: boolean }>(
      `/messages/conversations/${conversationId}/archive`,
      { archived },
      { accessToken },
    ),

  blockConversation: (
    accessToken: string,
    conversationId: string,
    reason?: string,
  ) =>
    apiClient.post<{ blocked: boolean }>(
      `/messages/conversations/${conversationId}/block`,
      reason ? { reason } : {},
      { accessToken },
    ),

  reportConversation: (
    accessToken: string,
    conversationId: string,
    payload: { messageId?: string; reason: string; details?: string },
  ) =>
    apiClient.post<{ id: string }>(
      `/messages/conversations/${conversationId}/report`,
      payload,
      { accessToken },
    ),

  uploadAttachment: (
    accessToken: string,
    conversationId: string,
    file: File,
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<{
      mediaId: string;
      mimeType: string;
      sizeBytes: number;
      originalName: string | null;
    }>(`/messages/conversations/${conversationId}/attachments`, formData, {
      accessToken,
    });
  },

  // Guest / Visitor
  startGuestConversation: (payload: {
    guestName: string;
    guestEmail: string;
    productId?: string;
    sellerId?: string;
    initialMessage: string;
  }) => apiClient.post<GuestStartResponse>('/messages/guest/start', payload),

  requestGuestRecovery: (email: string) =>
    apiClient.post<{ message: string }>('/messages/guest/recover', { email }),

  redeemGuestRecovery: (token: string) =>
    apiClient.post<GuestRecoveryRedeemResponse>('/messages/guest/recover/redeem', {
      token,
    }),

  getGuestConversation: (guestToken: string) =>
    apiClient.get<ConversationSummary>('/messages/guest/conversation', {
      headers: { 'x-guest-token': guestToken },
    }),

  getGuestMessages: (guestToken: string, cursor?: string | null) =>
    apiClient.get<PaginatedMessagesResponse>(
      `/messages/guest/conversation/messages${buildMessagesQuery(cursor)}`,
      { headers: { 'x-guest-token': guestToken } },
    ),

  sendGuestMessage: (guestToken: string, body: string) =>
    apiClient.post<ChatMessage>(
      '/messages/guest/conversation/messages',
      { body },
      { headers: { 'x-guest-token': guestToken } },
    ),

  markGuestRead: (guestToken: string) =>
    apiClient.post<{ readAt: string }>(
      '/messages/guest/conversation/read',
      undefined,
      { headers: { 'x-guest-token': guestToken } },
    ),

  reportGuestConversation: (
    guestToken: string,
    payload: { messageId?: string; reason: string; details?: string },
  ) =>
    apiClient.post<{ id: string }>(
      '/messages/guest/conversation/report',
      payload,
      { headers: { 'x-guest-token': guestToken } },
    ),

  // Independent Seller
  listSellerConversations: (
    accessToken: string,
    query: { archived?: boolean; search?: string; page?: number; limit?: number } = {},
  ) =>
    apiClient.get<PaginatedConversationsResponse>(
      `/seller/messages${buildConversationQuery(query)}`,
      { accessToken },
    ),

  getSellerUnreadCount: (accessToken: string) =>
    apiClient.get<{ unreadCount: number }>('/seller/messages/unread-count', {
      accessToken,
    }),

  getSellerConversation: (accessToken: string, conversationId: string) =>
    apiClient.get<ConversationSummary>(`/seller/messages/${conversationId}`, {
      accessToken,
    }),

  getSellerMessages: (
    accessToken: string,
    conversationId: string,
    cursor?: string | null,
  ) =>
    apiClient.get<PaginatedMessagesResponse>(
      `/seller/messages/${conversationId}/messages${buildMessagesQuery(cursor)}`,
      { accessToken },
    ),

  sendSellerMessage: (
    accessToken: string,
    conversationId: string,
    body: string,
    attachmentMediaIds?: string[],
  ) =>
    apiClient.post<ChatMessage>(
      `/seller/messages/${conversationId}/messages`,
      { body, ...(attachmentMediaIds?.length ? { attachmentMediaIds } : {}) },
      { accessToken },
    ),

  markSellerRead: (accessToken: string, conversationId: string) =>
    apiClient.post<{ readAt: string }>(
      `/seller/messages/${conversationId}/read`,
      undefined,
      { accessToken },
    ),

  archiveSellerConversation: (
    accessToken: string,
    conversationId: string,
    archived: boolean,
  ) =>
    apiClient.patch<{ archived: boolean }>(
      `/seller/messages/${conversationId}/archive`,
      { archived },
      { accessToken },
    ),

  blockSellerConversation: (
    accessToken: string,
    conversationId: string,
    reason?: string,
  ) =>
    apiClient.post<{ blocked: boolean }>(
      `/seller/messages/${conversationId}/block`,
      reason ? { reason } : {},
      { accessToken },
    ),

  reportSellerConversation: (
    accessToken: string,
    conversationId: string,
    payload: { messageId?: string; reason: string; details?: string },
  ) =>
    apiClient.post<{ id: string }>(
      `/seller/messages/${conversationId}/report`,
      payload,
      { accessToken },
    ),

  // Platform Admin
  listAdminConversations: (
    accessToken: string,
    query: { search?: string; page?: number; limit?: number } = {},
  ) =>
    apiClient.get<PaginatedConversationsResponse>(
      `/admin/messages${buildConversationQuery(query)}`,
      { accessToken },
    ),

  getAdminConversation: (accessToken: string, conversationId: string) =>
    apiClient.get<ConversationSummary>(`/admin/messages/${conversationId}`, {
      accessToken,
    }),

  getAdminMessages: (
    accessToken: string,
    conversationId: string,
    cursor?: string | null,
  ) =>
    apiClient.get<PaginatedMessagesResponse>(
      `/admin/messages/${conversationId}/messages${buildMessagesQuery(cursor)}`,
      { accessToken },
    ),

  sendAdminMessage: (
    accessToken: string,
    conversationId: string,
    body: string,
    attachmentMediaIds?: string[],
  ) =>
    apiClient.post<ChatMessage>(
      `/admin/messages/${conversationId}/messages`,
      { body, ...(attachmentMediaIds?.length ? { attachmentMediaIds } : {}) },
      { accessToken },
    ),

  markAdminRead: (accessToken: string, conversationId: string) =>
    apiClient.post<{ readAt: string }>(
      `/admin/messages/${conversationId}/read`,
      undefined,
      { accessToken },
    ),

  listAdminReports: (accessToken: string, status?: MessageReportStatus) =>
    apiClient.get<MessageReportItem[]>(
      `/admin/messages/reports${status ? `?status=${status}` : ''}`,
      { accessToken },
    ),

  reviewAdminReport: (
    accessToken: string,
    reportId: string,
    payload: { status: MessageReportStatus; resolutionNote?: string },
  ) =>
    apiClient.post<MessageReportItem>(
      `/admin/messages/reports/${reportId}/review`,
      payload,
      { accessToken },
    ),
};
