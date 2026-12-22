import type {
  AccountStatus,
  AgeVerificationStatus,
  UserRole,
} from '@prisma/client';

export interface JwtPayload {
  sub: string;
  role: UserRole;
  sessionId: string;
}

export interface SanitizedUser {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  accountStatus: AccountStatus;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  ageVerificationStatus: AgeVerificationStatus;
  avatarUrl: string | null;
  createdAt: Date;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  user: SanitizedUser;
}
