import { Flag, KeyRound, Mail, MessageSquare, Send, ShieldCheck, Store, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMessagingSocket } from '../../../hooks/useMessagingSocket';
import { ApiError } from '../../../services/api';
import {
  getStoredGuestSessions,
  messagingApi,
  saveStoredGuestSession,
  type StoredGuestSession,
} from '../../../services/messagingApi';
import type { ChatMessage, ConversationSummary } from '../../../types/messaging';

export function GuestMessagesPage() {
  const [searchParams] = useSearchParams();
  const recoveryParam = searchParams.get('recovery');
  const convParam = searchParams.get('c');

  const [sessions, setSessions] = useState<StoredGuestSession[]>(() =>
    getStoredGuestSessions(),
  );
  const [activeToken, setActiveToken] = useState<string | null>(() => {
    const all = getStoredGuestSessions();
    if (convParam) {
      const match = all.find((s) => s.conversationId === convParam);
      if (match) return match.guestToken;
    }
    return all[0]?.guestToken ?? null;
  });

  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recovering, setRecovering] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!recoveryParam) return;
    let active = true;
    setLoading(true);
    messagingApi
      .redeemGuestRecovery(recoveryParam)
      .then((res) => {
        if (!active) return;
        for (const item of res.conversations) {
          saveStoredGuestSession({
            conversationId: item.conversation.id,
            guestToken: item.guestToken,
            title:
              item.conversation.marketplace?.product?.name ??
              item.conversation.marketplace?.seller.storeName ??
              'Store Inquiry',
            createdAt: item.conversation.createdAt,
          });
        }
        const updated = getStoredGuestSessions();
        setSessions(updated);
        if (res.conversations[0]) {
          setActiveToken(res.conversations[0].guestToken);
        }
        setNotice('Your guest conversations have been restored.');
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Recovery link is invalid or expired.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [recoveryParam]);

  const loadGuestThread = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const [conv, msgs] = await Promise.all([
        messagingApi.getGuestConversation(token),
        messagingApi.getGuestMessages(token),
      ]);
      setConversation(conv);
      setMessages(msgs.items);
      void messagingApi.markGuestRead(token).catch(() => undefined);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to access this guest conversation.',
      );
      setConversation(null);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeToken) {
      void loadGuestThread(activeToken);
    }
  }, [activeToken, loadGuestThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useMessagingSocket({
    guestToken: activeToken,
    activeConversationId: conversation?.id ?? null,
    onMessageNew: ({ conversationId, message }) => {
      if (conversationId === conversation?.id) {
        setMessages((prev) =>
          prev.some((m) => m.id === message.id) ? prev : [...prev, message],
        );
        if (activeToken && message.senderParticipantId !== conversation.myParticipantId) {
          void messagingApi.markGuestRead(activeToken).catch(() => undefined);
        }
      }
    },
  });

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeToken || !draft.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const sent = await messagingApi.sendGuestMessage(activeToken, draft.trim());
      setMessages((prev) =>
        prev.some((m) => m.id === sent.id) ? prev : [...prev, sent],
      );
      setDraft('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  };

  const handleRecover = async (e: FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail.trim()) return;
    setRecovering(true);
    setError(null);
    setNotice(null);
    try {
      const res = await messagingApi.requestGuestRecovery(recoveryEmail.trim());
      setNotice(res.message);
      setRecoveryEmail('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send recovery email.');
    } finally {
      setRecovering(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeToken || !reportReason.trim()) return;
    setSubmittingReport(true);
    setError(null);
    try {
      await messagingApi.reportGuestConversation(activeToken, {
        reason: reportReason.trim(),
        details: reportDetails.trim() || undefined,
      });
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
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Guest Conversations
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Continue your private inquiry with TRENDY stores or recover access via email.
          </p>
        </div>
        <Link
          to="/login"
          className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-magenta)]"
        >
          Sign in to sync inquiries
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Left: Saved Sessions + Email Recovery */}
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Your Browser Inquiries
            </h2>
            {sessions.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                No saved guest conversations in this browser yet.
              </p>
            ) : (
              <div className="mt-3 space-y-1.5">
                {sessions.map((s) => (
                  <button
                    key={s.conversationId}
                    type="button"
                    onClick={() => setActiveToken(s.guestToken)}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      activeToken === s.guestToken
                        ? 'border-[var(--brand-magenta)] bg-[var(--brand-magenta)]/10 font-semibold text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--brand-magenta)]/50'
                    }`}
                  >
                    <p className="truncate">{s.title}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => void handleRecover(e)}
            className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs"
          >
            <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
              <KeyRound className="h-4 w-4 text-[var(--brand-magenta)]" />
              Recover Access
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Switched browsers? Enter the email you used to receive a secure access link.
            </p>
            <input
              type="email"
              required
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={recovering}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-4 py-2 font-semibold text-white hover:bg-[var(--brand-magenta-hover)] disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              {recovering ? 'Sending...' : 'Email Access Link'}
            </button>
          </form>
        </div>

        {/* Right: Active Guest Thread */}
        <div className="flex h-[540px] flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {!activeToken || !conversation ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <MessageSquare className="h-10 w-10 text-[var(--text-muted)] opacity-50" />
              <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
                {loading ? 'Loading conversation...' : 'Select or recover a conversation'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-[var(--text-secondary)]">
                You can start a new inquiry from any product or store page without creating an
                account.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {conversation.marketplace?.seller.type === 'PLATFORM'
                      ? 'TRENDY Official'
                      : conversation.marketplace?.seller.storeName ?? 'Store'}
                  </h2>
                  {conversation.marketplace?.product && (
                    <Link
                      to={`/products/${conversation.marketplace.product.slug}`}
                      className="text-[11px] font-medium text-[var(--brand-magenta)] hover:underline"
                    >
                      Product: {conversation.marketplace.product.name}
                    </Link>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-secondary)]">
                    <ShieldCheck className="h-3 w-3 text-[var(--brand-magenta)]" />
                    Private Guest Session
                  </span>
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-secondary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
                  >
                    <Flag className="h-3 w-3" />
                    Report
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((msg) => {
                  const isMine = msg.senderParticipantId === conversation.myParticipantId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="mb-1 text-[10px] text-[var(--text-muted)]">
                        {isMine ? 'You' : msg.senderName} •{' '}
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <div
                        className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          isMine
                            ? 'bg-[var(--brand-magenta)] text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {conversation.isBlocked ? (
                <div className="border-t border-[var(--border-subtle)] bg-rose-50 px-4 py-3 text-center text-xs text-rose-800">
                  Messaging has been disabled in this conversation.
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSend(e)}
                  className="flex items-center gap-2 border-t border-[var(--border-subtle)] p-3"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={2000}
                    placeholder="Write a reply..."
                    className="flex-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--brand-magenta-hover)] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
        <Store className="h-3.5 w-3.5" />
        <span>
          Your private contact details are never shared with sellers.
        </span>
      </div>

      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                Report Conversation
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-elevated)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmitReport(e)} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-primary)]">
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
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-[var(--text-primary)]">
                  Additional details
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-full border border-[var(--border-subtle)] px-4 py-2 font-semibold text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="rounded-full bg-[var(--brand-magenta)] px-4 py-2 font-semibold text-white hover:bg-[var(--brand-magenta-hover)]"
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
