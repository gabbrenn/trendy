jest.mock('@nestjs/jwt', () => ({
  JwtService: jest.fn().mockImplementation(() => ({
    signAsync: jest.fn().mockResolvedValue('signed-access-token'),
  })),
}));

import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { JwtService } from '@nestjs/jwt';
import {
  AccountStatus,
  AgeVerificationStatus,
  AuthTokenPurpose,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { RolesGuard } from './guards/roles.guard';
import type { AuthNotificationService } from './providers/auth-notification.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    session: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    authToken: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let notifications: {
    sendEmail: jest.Mock;
    sendSms: jest.Mock;
    isSmsProviderConfigured: jest.Mock;
  };

  const baseUser = {
    id: 'user-1',
    email: 'alice@example.com',
    phone: '+250788123456',
    passwordHash: '',
    firstName: 'Alice',
    lastName: 'Mugisha',
    role: UserRole.CUSTOMER,
    avatarMediaId: null,
    accountStatus: AccountStatus.ACTIVE,
    emailVerifiedAt: null,
    phoneVerifiedAt: null,
    ageVerificationStatus: AgeVerificationStatus.NOT_STARTED,
    ageVerifiedAt: null,
    lastLoginAt: null,
    deletionRequestedAt: null,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    baseUser.passwordHash = await bcrypt.hash('StrongPass123!', 4);

    prisma = {
      user: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      session: {
        create: jest.fn().mockResolvedValue({ id: 'session-1' }),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      authToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn().mockResolvedValue([]),
    };

    const config = new ConfigService({
      JWT_ACCESS_SECRET: 'test-secret-for-unit-tests-only',
      JWT_ACCESS_EXPIRES_IN: '15m',
      REFRESH_TOKEN_TTL_DAYS: '30',
      CORS_ORIGIN: 'http://localhost:5173',
    });

    notifications = {
      sendEmail: jest.fn().mockResolvedValue(undefined),
      sendSms: jest.fn().mockResolvedValue(undefined),
      isSmsProviderConfigured: jest.fn().mockReturnValue(false),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      {
        signAsync: jest.fn().mockResolvedValue('signed-access-token'),
      } as unknown as JwtService,
      config,
      notifications as unknown as AuthNotificationService,
    );
  });

  it('registers a CUSTOMER account and hashes the password', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue(baseUser);

    const result = await service.register(
      {
        email: 'Alice@Example.com',
        password: 'StrongPass123!',
        firstName: 'Alice',
      },
      { userAgent: 'jest', ipAddress: '127.0.0.1' },
    );

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'alice@example.com',
          role: UserRole.CUSTOMER,
        }),
      }),
    );
    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(
      (result.user as unknown as Record<string, unknown>).passwordHash,
    ).toBeUndefined();
    expect(notifications.sendEmail).toHaveBeenCalled();
  });

  it('rejects duplicate registration with ConflictException', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-1',
      email: 'alice@example.com',
      phone: null,
    });

    await expect(
      service.register(
        { email: 'alice@example.com', password: 'StrongPass123!' },
        {},
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in with valid credentials and rejects invalid password', async () => {
    prisma.user.findFirst.mockResolvedValue(baseUser);
    prisma.user.update.mockResolvedValue(baseUser);

    const ok = await service.login(
      { identifier: 'alice@example.com', password: 'StrongPass123!' },
      {},
    );
    expect(ok.user.id).toBe('user-1');

    await expect(
      service.login(
        { identifier: 'alice@example.com', password: 'WrongPassword!' },
        {},
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('detects refresh token reuse and revokes all user sessions', async () => {
    prisma.session.findUnique.mockResolvedValue({
      id: 'session-old',
      userId: 'user-1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      user: baseUser,
    });

    await expect(service.refresh('replayed-token', {})).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', revokedAt: null },
      }),
    );
  });

  it('returns generic message on forgotPassword regardless of user existence', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    const missing = await service.forgotPassword({
      identifier: 'nobody@example.com',
    });

    prisma.user.findFirst.mockResolvedValue(baseUser);
    const existing = await service.forgotPassword({
      identifier: 'alice@example.com',
    });

    expect(missing.message).toBe(existing.message);
    expect(notifications.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('resets password and revokes active sessions', async () => {
    prisma.authToken.findUnique.mockResolvedValue({
      id: 'tok-1',
      userId: 'user-1',
      purpose: AuthTokenPurpose.PASSWORD_RESET,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const result = await service.resetPassword({
      token: 'raw-reset-token',
      newPassword: 'NewStrongPassword123!',
    });

    expect(result.message).toContain('reset');
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('enforces role-based authorization in RolesGuard', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRole.PLATFORM_ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const makeCtx = (role: UserRole) =>
      ({
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ user: { sub: 'u1', role, sessionId: 's1' } }),
        }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(makeCtx(UserRole.CUSTOMER))).toThrow(
      ForbiddenException,
    );
    expect(guard.canActivate(makeCtx(UserRole.PLATFORM_ADMIN))).toBe(true);
  });

  it('allows unverified login by default and blocks when REQUIRE_EMAIL_VERIFICATION is true', async () => {
    prisma.user.findFirst.mockResolvedValue({
      ...baseUser,
      emailVerifiedAt: null,
    });
    prisma.user.update.mockResolvedValue({
      ...baseUser,
      emailVerifiedAt: null,
    });

    const allowed = await service.login(
      { identifier: 'alice@example.com', password: 'StrongPass123!' },
      {},
    );
    expect(allowed.accessToken).toBe('signed-access-token');

    const strictConfig = new ConfigService({
      JWT_ACCESS_SECRET: 'test-secret-for-unit-tests-only',
      JWT_ACCESS_EXPIRES_IN: '15m',
      REFRESH_TOKEN_TTL_DAYS: '30',
      CORS_ORIGIN: 'http://localhost:5173',
      REQUIRE_EMAIL_VERIFICATION: 'true',
    });

    const strictService = new AuthService(
      prisma as unknown as PrismaService,
      {
        signAsync: jest.fn().mockResolvedValue('signed-access-token'),
      } as unknown as JwtService,
      strictConfig,
      notifications as unknown as AuthNotificationService,
    );

    await expect(
      strictService.login(
        { identifier: 'alice@example.com', password: 'StrongPass123!' },
        {},
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
