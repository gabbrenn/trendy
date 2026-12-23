import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Ban,
  CheckCheck,
  Flag,
  ImagePlus,
  MessageSquare,
  Package,
  Search,
  Send,
  ShieldAlert,
  Store,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMessagingSocket } from '../../hooks/useMessagingSocket';
import { ApiError, resolveApiAssetUrl } from '../../services/api';
import { messagingApi } from '../../services/messagingApi';
import type { ChatMessage, ConversationSummary } from '../../types/messaging';
import { formatRwf } from '../../utils/format';
import { AttachmentImage } from './AttachmentImage';

export type InboxMode = 'customer' | 'seller' | 'admin';

interface MessagingInboxProps {
  mode: InboxMode;
  accessToken: string;
  title: string;
  subtitle: string;
  onUnreadChanged?: () => void;
}

export function MessagingInbox({
  mode,
  accessToken,
  title,
  subtitle,
  onUnreadChanged,
}: MessagingInboxProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialConvId = searchParams.get('conversation');

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [archivedFilter, setArchivedFilter] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(initialConvId);
  const [activeConv, setActiveConv] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<
    Array<{ mediaId: string; originalName: string | null }>
  >([]);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const fetchList = useCallback(async () => {
    setLoadingList(true);
    try {
      const res =
        mode === 'seller'
          ? await messagingApi.listSellerConversations(accessToken, {
              archived: archivedFilter,
              search: appliedSearch || undefined,
              limit: 30,
            })
          : mode === 'admin'
            ? await messagingApi.listAdminConversations(accessToken, {
                search: appliedSearch || undefined,
                limit: 30,
              })
            : await messagingApi.listCustomerConversations(accessToken, {
                archived: archivedFilter,
                search: appliedSearch || undefined,
                limit: 30,
              });

      setConversations(res.items);
      if (!selectedId && res.items.length > 0 && window.innerWidth >= 1024) {
        setSelectedId(res.items[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load conversations.');
    } finally {
      setLoadingList(false);
    }
  }, [mode, accessToken, archivedFilter, appliedSearch, selectedId]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  const markRead = useCallback(
    async (convId: string) => {
      try {
        if (mode === 'seller') {
          await messagingApi.markSellerRead(accessToken, convId);
        } else if (mode === 'admin') {
          await messagingApi.markAdminRead(accessToken, convId);
        } else {
          await messagingApi.markCustomerRead(accessToken, convId);
        }
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
        );
        onUnreadChanged?.();
      } catch {
        // Ignore silent read error
      }
    },
    [mode, accessToken, onUnreadChanged],
  );

  const loadConversation = useCallback(
    async (convId: string) => {
      setLoadingMessages(true);
      setError(null);
      try {
        const [conv, msgRes] = await Promise.all([
          mode === 'seller'
            ? messagingApi.getSellerConversation(accessToken, convId)
            : mode === 'admin'
              ? messagingApi.getAdminConversation(accessToken, convId)
              : messagingApi.getCustomerConversation(accessToken, convId),
          mode === 'seller'
            ? messagingApi.getSellerMessages(accessToken, convId)
            : mode === 'admin'
              ? messagingApi.getAdminMessages(accessToken, convId)
              : messagingApi.getCustomerMessages(accessToken, convId),
        ]);
        setActiveConv(conv);
        setMessages(msgRes.items);
        setHasMoreMessages(msgRes.hasMore);
        setNextCursor(msgRes.nextCursor);
        void markRead(convId);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to open conversation.');
      } finally {
        setLoadingMessages(false);
      }
    },
    [mode, accessToken, markRead],
  );

  useEffect(() => {
    if (selectedId) {
      void loadConversation(selectedId);
    } else {
      setActiveConv(null);
      setMessages([]);
    }
  }, [selectedId, loadConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useMessagingSocket({
    accessToken,
    activeConversationId: selectedId,
    onMessageNew: ({ conversationId, message }) => {
      if (conversationId === selectedId) {
        setMessages((prev) =>
          prev.some((m) => m.id === message.id) ? prev : [...prev, message],
        );
        if (message.senderParticipantId !== activeConv?.myParticipantId) {
          void markRead(conversationId);
        }
      }
    },
    onInboxUpdate: ({ conversationId, message }) => {
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conversationId);
        if (!exists) {
          void fetchList();
          return prev;
        }
        return prev
          .map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  lastMessageAt: message.createdAt,
                  lastMessagePreview: message.body,
                  unreadCount:
                    conversationId === selectedId ? 0 : c.unreadCount + 1,
                }
              : c,
          )
          .sort((a, b) =>
            (b.lastMessageAt ?? b.createdAt).localeCompare(
              a.lastMessageAt ?? a.createdAt,
            ),
          );
      });
      onUnreadChanged?.();
    },
    onConversationRead: ({ conversationId, participantId, readAt }) => {
      if (conversationId !== selectedId) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.senderParticipantId !== participantId &&
          !m.reads.some((r) => r.participantId === participantId)
            ? { ...m, reads: [...m.reads, { participantId, readAt }] }
            : m,
        ),
      );
    },
  });

  const handleSelectConversation = (convId: string) => {
    setSelectedId(convId);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('conversation', convId);
      return next;
    });
  };

  const handleLoadOlder = async () => {
    if (!selectedId || !nextCursor) return;
    try {
      const res =
        mode === 'seller'
          ? await messagingApi.getSellerMessages(accessToken, selectedId, nextCursor)
          : mode === 'admin'
            ? await messagingApi.getAdminMessages(accessToken, selectedId, nextCursor)
            : await messagingApi.getCustomerMessages(accessToken, selectedId, nextCursor);
      setMessages((prev) => [...res.items, ...prev]);
      setHasMoreMessages(res.hasMore);
      setNextCursor(res.nextCursor);
    } catch {
      // Ignore load older error
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedId || !draft.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const mediaIds = pendingAttachments.map((a) => a.mediaId);
      const sent =
        mode === 'seller'
          ? await messagingApi.sendSellerMessage(accessToken, selectedId, draft.trim(), mediaIds)
          : mode === 'admin'
            ? await messagingApi.sendAdminMessage(accessToken, selectedId, draft.trim(), mediaIds)
            : await messagingApi.sendCustomerMessage(accessToken, selectedId, draft.trim(), mediaIds);

      setMessages((prev) =>
        prev.some((m) => m.id === sent.id) ? prev : [...prev, sent],
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedId
            ? { ...c, lastMessageAt: sent.createdAt, lastMessagePreview: sent.body }
            : c,
        ),
      );
      setDraft('');
      setPendingAttachments([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleAttachmentUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedId) return;
    setUploadingAttachment(true);
    setError(null);
    try {
      const uploaded = await messagingApi.uploadAttachment(
        accessToken,
        selectedId,
        file,
      );
      setPendingAttachments((prev) => [
        ...prev,
        { mediaId: uploaded.mediaId, originalName: uploaded.originalName },
      ]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload attachment.');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleArchive = async () => {
    if (!activeConv) return;
    const nextArchived = !activeConv.isArchived;
    try {
      if (mode === 'seller') {
        await messagingApi.archiveSellerConversation(
          accessToken,
          activeConv.id,
          nextArchived,
        );
      } else {
        await messagingApi.archiveCustomerConversation(
          accessToken,
          activeConv.id,
          nextArchived,
        );
      }
      setNotice(nextArchived ? 'Conversation archived.' : 'Conversation restored.');
      setSelectedId(null);
      await fetchList();
      onUnreadChanged?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update archive status.');
    }
  };

  const handleBlock = async () => {
    if (!activeConv) return;
    try {
      if (mode === 'seller') {
        await messagingApi.blockSellerConversation(accessToken, activeConv.id);
      } else {
        await messagingApi.blockConversation(accessToken, activeConv.id);
      }
      setActiveConv((prev) =>
        prev ? { ...prev, isBlocked: true, blockedByMe: true } : prev,
      );
      setNotice('Participant blocked. Messaging is now disabled in this conversation.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to block participant.');
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConv || !reportReason.trim()) return;
    setSubmittingReport(true);
    try {
      if (mode === 'seller') {
        await messagingApi.reportSellerConversation(accessToken, activeConv.id, {
          reason: reportReason.trim(),
          details: reportDetails.trim() || undefined,
        });
      } else {
        await messagingApi.reportConversation(accessToken, activeConv.id, {
          reason: reportReason.trim(),
          details: reportDetails.trim() || undefined,
        });
      }
      setReportOpen(false);
      setReportReason('');
      setReportDetails('');
      setNotice('Report submitted to TRENDY moderation.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#1f1218]">{title}</h1>
        <p className="mt-1 text-xs text-[#705561]">{subtitle}</p>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid h-[640px] overflow-hidden rounded-xl border border-[#ebdfe5] bg-white lg:grid-cols-[320px_1fr]">
        {/* Left Pane: Conversation List */}
        <div
          className={`flex flex-col border-r border-[#ebdfe5] ${
            selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="space-y-2.5 border-b border-[#ebdfe5] p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedSearch(searchInput.trim());
              }}
              className="relative"
            >
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8e6f7d]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!e.target.value.trim()) setAppliedSearch('');
                }}
                placeholder="Search conversations..."
                className="w-full rounded-md border border-[#e0cfd7] bg-[#fcf9fa] py-1.5 pr-3 pl-8 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              />
            </form>

            {mode !== 'admin' && (
              <div className="flex gap-1.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setArchivedFilter(false)}
                  className={`flex-1 rounded-md py-1 transition-colors ${
                    !archivedFilter
                      ? 'bg-[#49152d] text-white'
                      : 'bg-[#f8f2f5] text-[#5e4450] hover:bg-[#efe4ea]'
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setArchivedFilter(true)}
                  className={`flex-1 rounded-md py-1 transition-colors ${
                    archivedFilter
                      ? 'bg-[#49152d] text-white'
                      : 'bg-[#f8f2f5] text-[#5e4450] hover:bg-[#efe4ea]'
                  }`}
                >
                  Archived
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#f3eaee]">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-[#705561]">
                Loading conversations...
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <MessageSquare className="h-8 w-8 text-[#c4aeb8]" />
                <p className="mt-2 text-xs font-semibold text-[#1f1218]">
                  No conversations yet
                </p>
                <p className="mt-1 text-[11px] text-[#705561]">
                  {mode === 'customer'
                    ? 'Visit any product or store page to start a chat.'
                    : 'Customer inquiries will appear here.'}
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                const displayTitle =
                  mode === 'customer'
                    ? conv.marketplace?.seller.type === 'PLATFORM'
                      ? 'TRENDY Official'
                      : conv.marketplace?.seller.storeName ?? conv.counterpart.name
                    : conv.counterpart.name;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full px-3.5 py-3 text-left transition-colors ${
                      isSelected ? 'bg-[#fdf2f6]' : 'hover:bg-[#fcf9fa]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-[#1f1218]">
                            {displayTitle}
                          </span>
                          {conv.counterpart.isGuest && (
                            <span className="rounded bg-[#f3e8ee] px-1.5 py-0.5 text-[9px] font-semibold text-[#705561]">
                              Guest
                            </span>
                          )}
                        </div>
                        {conv.marketplace?.product && (
                          <p className="mt-0.5 truncate text-[11px] font-medium text-[#b52e65]">
                            {conv.marketplace.product.name}
                          </p>
                        )}
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#b52e65] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-1 text-[11px] text-[#705561]">
                      {conv.lastMessagePreview ?? 'No messages yet'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Active Thread */}
        <div
          className={`flex flex-col bg-[#fcfafb] ${
            selectedId ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedId || !activeConv ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <MessageSquare className="h-10 w-10 text-[#c4aeb8]" />
              <p className="mt-3 text-sm font-semibold text-[#1f1218]">
                Select a conversation
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#705561]">
                Choose a thread from the left to view message history and reply in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ebdfe5] bg-white px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="rounded p-1 text-[#5e4450] hover:bg-[#f7f2f4] lg:hidden"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-[#1f1218]">
                        {mode === 'customer'
                          ? activeConv.marketplace?.seller.type === 'PLATFORM'
                            ? 'TRENDY Official'
                            : activeConv.marketplace?.seller.storeName ??
                              activeConv.counterpart.name
                          : activeConv.counterpart.name}
                      </h2>
                      {activeConv.counterpart.isGuest && (
                        <span className="rounded bg-[#f3e8ee] px-1.5 py-0.5 text-[10px] font-semibold text-[#705561]">
                          Guest Visitor
                        </span>
                      )}
                    </div>
                    {activeConv.marketplace?.seller && (
                      <Link
                        to={`/stores/${activeConv.marketplace.seller.slug}`}
                        className="inline-flex items-center gap-1 text-[11px] text-[#705561] hover:text-[#b52e65]"
                      >
                        <Store className="h-3 w-3" />
                        {activeConv.marketplace.seller.storeName}
                      </Link>
                    )}
                  </div>
                </div>

                {mode !== 'admin' && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleArchive()}
                      className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 text-[11px] font-semibold text-[#4d3540] hover:bg-[#f7f2f4]"
                    >
                      {activeConv.isArchived ? (
                        <>
                          <ArchiveRestore className="h-3.5 w-3.5" />
                          Unarchive
                        </>
                      ) : (
                        <>
                          <Archive className="h-3.5 w-3.5" />
                          Archive
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportOpen(true)}
                      className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 text-[11px] font-semibold text-[#4d3540] hover:bg-[#f7f2f4]"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      Report
                    </button>
                    {!activeConv.isBlocked && (
                      <button
                        type="button"
                        onClick={() => void handleBlock()}
                        className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Block
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Product Context Banner */}
              {activeConv.marketplace?.product && (
                <Link
                  to={`/products/${activeConv.marketplace.product.slug}`}
                  className="flex items-center gap-3 border-b border-[#ebdfe5] bg-[#fdf7f9] px-4 py-2.5 transition-colors hover:bg-[#faeff3]"
                >
                  {resolveApiAssetUrl(activeConv.marketplace.product.primaryImageUrl) ? (
                    <img
                      src={
                        resolveApiAssetUrl(
                          activeConv.marketplace.product.primaryImageUrl,
                        ) ?? undefined
                      }
                      alt={activeConv.marketplace.product.name}
                      className="h-10 w-10 rounded object-cover border border-[#ebdfe5]"
                    />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded border border-[#ebdfe5] bg-white text-[#a08491]">
                      <Package className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#1f1218]">
                      {activeConv.marketplace.product.name}
                    </p>
                    <p className="text-[11px] font-semibold text-[#b52e65]">
                      {formatRwf(activeConv.marketplace.product.basePriceRwf)}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-[#705561]">
                    View Product →
                  </span>
                </Link>
              )}

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {hasMoreMessages && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => void handleLoadOlder()}
                      className="rounded-full border border-[#e0cfd7] bg-white px-3 py-1 text-[11px] font-semibold text-[#5e4450] hover:bg-[#f7f2f4]"
                    >
                      Load older messages
                    </button>
                  </div>
                )}

                {loadingMessages ? (
                  <div className="py-10 text-center text-xs text-[#705561]">
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#705561]">
                    Send the first message below to start the conversation.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine =
                      msg.senderParticipantId === activeConv.myParticipantId;
                    const seenByOther = msg.reads.some(
                      (r) => r.participantId !== activeConv.myParticipantId,
                    );

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        <span className="mb-1 text-[10px] font-medium text-[#8e6f7d]">
                          {isMine ? 'You' : msg.senderName} •{' '}
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            isMine
                              ? 'bg-[#49152d] text-white'
                              : 'border border-[#ebdfe5] bg-white text-[#1f1218]'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                          {msg.attachments.length > 0 && (
                            <div className="mt-2 space-y-1.5">
                              {msg.attachments.map((att) => (
                                <AttachmentImage
                                  key={att.id}
                                  attachment={att}
                                  accessToken={accessToken}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        {isMine && seenByOther && (
                          <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] text-[#8e6f7d]">
                            <CheckCheck className="h-3 w-3 text-[#b52e65]" />
                            Seen
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              {activeConv.isBlocked ? (
                <div className="flex items-center justify-center gap-2 border-t border-[#ebdfe5] bg-rose-50 px-4 py-3 text-xs text-rose-800">
                  <ShieldAlert className="h-4 w-4" />
                  Messaging is disabled because this conversation has been blocked.
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSend(e)}
                  className="border-t border-[#ebdfe5] bg-white p-3"
                >
                  {pendingAttachments.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {pendingAttachments.map((att) => (
                        <span
                          key={att.mediaId}
                          className="inline-flex items-center gap-1 rounded-full bg-[#fdf2f6] px-2.5 py-1 text-[11px] font-medium text-[#49152d]"
                        >
                          {att.originalName ?? 'Image'}
                          <button
                            type="button"
                            onClick={() =>
                              setPendingAttachments((prev) =>
                                prev.filter((p) => p.mediaId !== att.mediaId),
                              )
                            }
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <label
                      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e0cfd7] text-[#5e4450] hover:bg-[#f7f2f4]"
                      title="Attach image"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleAttachmentUpload(e)}
                        disabled={uploadingAttachment}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      maxLength={2000}
                      placeholder={
                        uploadingAttachment
                          ? 'Uploading attachment...'
                          : 'Write a message...'
                      }
                      className="flex-1 rounded-full border border-[#e0cfd7] bg-[#fcf9fa] px-4 py-2 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#b52e65] px-4 text-xs font-semibold text-white hover:bg-[#9b2454] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-[#ebdfe5] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#ebdfe5] pb-3">
              <h3 className="text-sm font-bold text-[#1f1218]">
                Report Conversation
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded p-1 text-[#705561] hover:bg-[#f7f2f4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitReport(e)} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#3f2a34]">
                  Reason *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={200}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="e.g. Harassment, spam, or policy violation"
                  className="w-full rounded border border-[#e0cfd7] px-3 py-2 text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[#3f2a34]">
                  Additional details
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="w-full rounded border border-[#e0cfd7] px-3 py-2 text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded border border-[#e0cfd7] px-4 py-2 font-semibold text-[#5e4450]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="rounded bg-[#b52e65] px-4 py-2 font-semibold text-white hover:bg-[#9b2454]"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
