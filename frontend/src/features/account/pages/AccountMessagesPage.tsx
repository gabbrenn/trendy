import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { MessagingInbox } from '../../../components/messaging/MessagingInbox';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError } from '../../../services/api';
import { messagingApi } from '../../../services/messagingApi';

export function AccountMessagesPage() {
  const { accessToken, user } = useAuth();
  const [claimNotice, setClaimNotice] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);

  if (!accessToken) return null;

  const handleClaimGuest = async () => {
    setClaiming(true);
    setClaimNotice(null);
    try {
      const res = await messagingApi.claimGuestConversations(accessToken);
      setClaimNotice(
        res.claimedCount > 0
          ? `Linked ${res.claimedCount} guest conversation(s) to your account.`
          : 'No unclaimed guest conversations matched your verified email.',
      );
    } catch (err) {
      setClaimNotice(
        err instanceof ApiError ? err.message : 'Unable to check guest conversations.',
      );
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="space-y-4">
      {user?.emailVerifiedAt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#ebdfe5] bg-white px-4 py-2.5 text-xs">
          <span className="text-[#5e4450]">
            Previously messaged a store as a guest using{' '}
            <strong className="text-[#1f1218]">{user.email}</strong>?
          </span>
          <button
            type="button"
            disabled={claiming}
            onClick={() => void handleClaimGuest()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e0cfd7] px-3 py-1 text-[11px] font-semibold text-[#49152d] hover:border-[#b52e65] hover:text-[#b52e65]"
          >
            <Sparkles className="h-3 w-3" />
            {claiming ? 'Checking...' : 'Sync Guest Inquiries'}
          </button>
        </div>
      )}

      {claimNotice && (
        <div className="rounded-md border border-[#ebdfe5] bg-[#fdf7f9] px-4 py-2 text-xs text-[#49152d]">
          {claimNotice}
        </div>
      )}

      <MessagingInbox
        mode="customer"
        accessToken={accessToken}
        title="Messages"
        subtitle="Chat privately with independent sellers and TRENDY support about products or orders."
      />
    </div>
  );
}
