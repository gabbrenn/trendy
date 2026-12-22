import { AdminUsersDirectory } from '../components/AdminUsersDirectory';

export function AdminSellersPage() {
  return (
    <AdminUsersDirectory
      mode="sellers"
      title="Independent Sellers"
      subtitle="Overview of accounts with the Independent Seller role. Onboarding approval workflows will be added in the Seller Onboarding phase."
      emptyTitle="No independent seller accounts yet"
      emptyDescription="Independent seller accounts will appear here once seller onboarding is enabled or seller accounts are created."
    />
  );
}
