import type { AccountStatus, AgeVerificationStatus, UserRole } from './auth';

export interface AdminUserSummary {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  ageVerificationStatus?: AgeVerificationStatus;
  avatarUrl?: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  addressCount?: number;
}

export interface AdminDashboardSummary {
  users: {
    total: number;
    customers: number;
    independentSellers: number;
    platformAdmins: number;
    active: number;
    suspended: number;
    deactivated: number;
    verifiedEmails: number;
    verifiedPhones: number;
    newLast30Days: number;
  };
  activity: {
    activeSessions: number;
    savedAddresses: number;
    wishlists: number;
    uploadedMedia: number;
  };
  recentUsers: AdminUserSummary[];
}

export interface AdminPaginatedUsers {
  items: AdminUserSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminUserDetail extends AdminUserSummary {
  ageVerificationStatus: AgeVerificationStatus;
  avatarUrl: string | null;
  counts: {
    addresses: number;
    activeSessions: number;
    wishlistItems: number;
  };
}

export interface AdminUsersQuery {
  search?: string;
  status?: AccountStatus | '';
  page?: number;
  limit?: number;
}
