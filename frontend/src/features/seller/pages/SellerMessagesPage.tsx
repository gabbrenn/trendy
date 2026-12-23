import { MessagingInbox } from '../../../components/messaging/MessagingInbox';
import { useAuth } from '../../../hooks/useAuth';

export function SellerMessagesPage() {
  const { accessToken } = useAuth();
  if (!accessToken) return null;

  return (
    <MessagingInbox
      mode="seller"
      accessToken={accessToken}
      title="Store Messages"
      subtitle="Respond to customer and visitor inquiries about your store and products."
    />
  );
}
