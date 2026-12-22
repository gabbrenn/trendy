export type SellerApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type SellerStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
export type SellerType = 'PLATFORM' | 'INDEPENDENT';

export interface SellerProfile {
  id: string;
  ownerUserId: string;
  type: SellerType;
  status: SellerStatus;
  storeName: string;
  slug: string;
  description: string | null;
  businessName: string | null;
  businessEmail: string | null;
  businessPhone: string | null;
  city: string | null;
  district: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface SellerApplication {
  id: string;
  userId: string;
  sellerId: string | null;
  status: SellerApplicationStatus;
  applicantFullName: string;
  businessName: string | null;
  storeName: string;
  storeSlug: string;
  storeDescription: string;
  businessCategory: string;
  contactEmail: string;
  contactPhone: string;
  city: string;
  district: string;
  nationalIdOrTin: string | null;
  notes: string | null;
  rejectionReason: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerOnboardingStatusResponse {
  hasSellerAccount: boolean;
  seller: SellerProfile | null;
  application: SellerApplication | null;
}

export interface SubmitSellerApplicationPayload {
  applicantFullName: string;
  businessName?: string;
  storeName: string;
  storeDescription: string;
  businessCategory: string;
  contactEmail: string;
  contactPhone: string;
  city: string;
  district: string;
  nationalIdOrTin?: string;
  notes?: string;
}

export interface AdminSellerApplicationItem extends SellerApplication {
  user?: {
    id: string;
    email: string | null;
    phone: string | null;
    firstName: string | null;
    lastName: string | null;
    role: string;
    accountStatus: string;
    createdAt?: string;
  };
  reviewedBy?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
  } | null;
  seller?: SellerProfile | null;
}

export interface AdminSellerApplicationsListResponse {
  items: AdminSellerApplicationItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SellerDashboardResponse {
  seller: SellerProfile;
  application: {
    id: string;
    status: SellerApplicationStatus;
    businessCategory: string;
    submittedAt: string;
    reviewedAt: string | null;
  } | null;
  upcomingModules: {
    products: boolean;
    inventory: boolean;
    orders: boolean;
    settlements: boolean;
  };
}
