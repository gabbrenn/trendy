import { AdminUsersDirectory } from '../components/AdminUsersDirectory';

export function AdminCustomersPage() {
  return (
    <AdminUsersDirectory
      mode="customers"
      title="Customer Accounts"
      subtitle="Search and inspect registered customer accounts, verification status, and activity."
      emptyTitle="No customer accounts found"
      emptyDescription="Try adjusting your search query or status filter."
    />
  );
}
