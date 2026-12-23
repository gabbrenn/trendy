import { MessageSquare, Send, ShieldCheck, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../services/api';
import { messagingApi, saveStoredGuestSession } from '../../services/messagingApi';

interface GuestInquiryModalProps {
  open: boolean;
  onClose: () => void;
  sellerId: string;
  sellerName: string;
  productId?: string;
  productName?: string;
}

export function GuestInquiryModal({
  open,
  onClose,
  sellerId,
  sellerName,
  productId,
  productName,
}: GuestInquiryModalProps) {
  const navigate = useNavigate();
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [initialMessage, setInitialMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await messagingApi.startGuestConversation({
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        ...(productId ? { productId } : { sellerId }),
        initialMessage: initialMessage.trim(),
      });

      saveStoredGuestSession({
        conversationId: res.conversation.id,
        guestToken: res.guestToken,
        title: productName ? `${productName} — ${sellerName}` : sellerName,
        createdAt: res.conversation.createdAt,
      });

      onClose();
      navigate(`/messages/guest?c=${encodeURIComponent(res.conversation.id)}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send your inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[var(--brand-magenta)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Message {sellerName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-5 text-xs">
          {productName && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
              Inquiry about: <strong className="text-[var(--text-primary)]">{productName}</strong>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-[var(--text-primary)]">
              Your Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="How should the seller address you?"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[var(--text-primary)]">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              placeholder="Used only for reply notifications & access recovery"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-[var(--text-primary)]">
              Your Question *
            </label>
            <textarea
              required
              rows={3}
              minLength={1}
              maxLength={2000}
              value={initialMessage}
              onChange={(e) => setInitialMessage(e.target.value)}
              placeholder="Ask about sizing, discreet shipping, availability..."
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-[var(--text-primary)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-[var(--bg-surface-elevated)] p-2.5 text-[11px] text-[var(--text-secondary)]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-magenta)]" />
            <span>
              No account required. We&apos;ll save a private access token in this browser and
              email you when the seller replies.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[var(--border-subtle)] px-4 py-2 font-semibold text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-5 py-2 font-semibold text-white hover:bg-[var(--brand-magenta-hover)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Sending...' : 'Send Inquiry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
