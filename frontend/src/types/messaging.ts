export type ConversationContextType = 'MARKETPLACE' | 'CONNECT';
export type MessageReportStatus = 'OPEN' | 'REVIEWED' | 'DISMISSED';

export interface MessageAttachmentItem {
  id: string;
  mediaId: string;
  mimeType: string;
  sizeBytes: number;
  originalName: string | null;
  url: string;
}

export interface MessageReadItem {
  participantId: string;
  readAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderParticipantId: string;
  senderUserId: string | null;
  senderRole: string | null;
  senderName: string;
  isGuestSender: boolean;
  body: string;
  createdAt: string;
  attachments: MessageAttachmentItem[];
  reads: MessageReadItem[];
}

export interface ConversationSummary {
  id: string;
  context: ConversationContextType;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  createdAt: string;
  unreadCount: number;
  isArchived: boolean;
  isBlocked: boolean;
  blockedByMe: boolean;
  myParticipantId: string | null;
  counterpart: {
    name: string;
    isGuest: boolean;
    role: string | null;
  };
  marketplace: {
    isPlatformInquiry: boolean;
    seller: {
      id: string;
      storeName: string;
      slug: string;
      type: 'PLATFORM' | 'INDEPENDENT';
    };
    product: {
      id: string;
      name: string;
      slug: string;
      basePriceRwf: number;
      primaryImageUrl: string | null;
    } | null;
  } | null;
}

export interface PaginatedConversationsResponse {
  items: ConversationSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginatedMessagesResponse {
  items: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface GuestStartResponse {
  guestToken: string;
  conversation: ConversationSummary;
}

export interface GuestRecoveryRedeemResponse {
  conversations: Array<{
    guestToken: string;
    conversation: ConversationSummary;
  }>;
}

export interface MessageReportItem {
  id: string;
  conversationId: string;
  messageId: string | null;
  reason: string;
  details: string | null;
  status: MessageReportStatus;
  resolutionNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  message: {
    id: string;
    body: string;
    createdAt: string;
  } | null;
  reporterUser: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  } | null;
  reporterParticipant: {
    id: string;
    guestName: string | null;
  } | null;
  conversation: {
    id: string;
    context: ConversationContextType;
    lastMessageAt: string | null;
    marketplaceContext: {
      isPlatformInquiry: boolean;
      seller: { id: string; storeName: string; slug: string };
      product: { id: string; name: string; slug: string } | null;
    } | null;
  };
}

export interface PublicStoreProfile {
  id: string;
  type: 'PLATFORM' | 'INDEPENDENT';
  storeName: string;
  slug: string;
  description: string | null;
  city: string | null;
  district: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  products: Array<{
    id: string;
    name: string;
    slug: string;
    basePriceRwf: number;
    compareAtPriceRwf: number | null;
    isAvailable: boolean;
    isFeatured: boolean;
    primaryImageUrl: string | null;
    category: { id: string; name: string; slug: string };
  }>;
}
