import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  AccountStatus,
  AuthTokenPurpose,
  UserRole,
  type User,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt } from 'crypto';
import {
  buildPasswordResetEmailTemplate,
  buildVerificationEmailTemplate,
} from '../mail/email-templates';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailConfirmDto,
  VerifyEmailRequestDto,
  VerifyPhoneConfirmDto,
  VerifyPhoneRequestDto,
} from './dto/auth.dto';
import type {
  AuthSessionResult,
  JwtPayload,
  SanitizedUser,
} from './interfaces/auth.types';
import { AuthNotificationService } from './providers/auth-notification.service';

const BCRYPT_ROUNDS = 12;
const EMAIL_VERIFY_TTL_MINUTES = 60 * 24; // 24 hours
const PHONE_VERIFY_TTL_MINUTES = 15;
const PASSWORD_RESET_TTL_MINUTES = 30;

export interface SessionClientContext {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly notifications: AuthNotificationService,
  ) {}

  async register(
    dto: RegisterDto,
    ctx: SessionClientContext,
  ): Promise<AuthSessionResult> {
    const email = dto.email?.trim().toLowerCase() || null;
    const phone = dto.phone?.trim() || null;

    if (!email && !phone) {
      throw new BadRequestException(
        'Please provide an email address or phone number.',
      );
    }

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])],
      },
      select: { id: true, email: true, phone: true },
    });

    if (existing) {
      if (email && existing.email === email) {
        throw new ConflictException(
          'An account with this email address already exists.',
        );
      }
      throw new ConflictException(
        'An account with this phone number already exists.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    // Public registration strictly creates CUSTOMER accounts only.
    const user = await this.prisma.user.create({
      data: {
        email,
        phone,
        passwordHash,
        firstName: dto.firstName?.trim() || null,
        lastName: dto.lastName?.trim() || null,
        role: UserRole.CUSTOMER,
        accountStatus: AccountStatus.ACTIVE,
        lastLoginAt: new Date(),
      },
    });

    if (email) {
      await this.issueEmailVerificationToken(user.id, email);
    } else if (phone) {
      await this.issuePhoneVerificationCode(user.id, phone);
    }

    return this.createSessionTokens(user, ctx);
  }

  async login(
    dto: LoginDto,
    ctx: SessionClientContext,
  ): Promise<AuthSessionResult> {
    const rawIdentifier = dto.identifier.trim();
    const isEmail = rawIdentifier.includes('@');
    const normalized = isEmail ? rawIdentifier.toLowerCase() : rawIdentifier;

    const user = await this.prisma.user.findFirst({
      where: isEmail ? { email: normalized } : { phone: normalized },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (user.accountStatus !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException(
        'Your account is not active. Please contact support.',
      );
    }

    const requireEmailVerification =
      this.config.get<string>('REQUIRE_EMAIL_VERIFICATION', 'false') === 'true';
    if (requireEmailVerification && user.email && !user.emailVerifiedAt) {
      throw new ForbiddenException(
        'Please verify your email address before signing in.',
      );
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.createSessionTokens(updatedUser, ctx);
  }

  async refresh(
    refreshToken: string | undefined,
    ctx: SessionClientContext,
  ): Promise<AuthSessionResult> {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is missing.');
    }

    const tokenHash = this.hashToken(refreshToken);
    const existingSession = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!existingSession) {
      throw new UnauthorizedException('Invalid refresh session.');
    }

    // Reuse detection: if a previously rotated/revoked token is replayed, revoke all user sessions.
    if (existingSession.revokedAt) {
      await this.prisma.session.updateMany({
        where: { userId: existingSession.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected. Please sign in again.',
      );
    }

    if (existingSession.expiresAt <= new Date()) {
      await this.prisma.session.update({
        where: { id: existingSession.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh session has expired.');
    }

    const { user } = existingSession;
    if (user.deletedAt || user.accountStatus !== AccountStatus.ACTIVE) {
      throw new UnauthorizedException('Account is inactive.');
    }

    await this.prisma.session.update({
      where: { id: existingSession.id },
      data: { revokedAt: new Date() },
    });

    return this.createSessionTokens(user, ctx);
  }

  async logout(refreshToken: string | undefined): Promise<{ message: string }> {
    if (refreshToken) {
      const tokenHash = this.hashToken(refreshToken);
      await this.prisma.session.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { message: 'Logged out successfully.' };
  }

  async getMe(userId: string): Promise<SanitizedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        avatarMedia: {
          select: { url: true },
        },
      },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User account not found.');
    }

    return this.sanitizeUser(user);
  }

  async requestEmailVerification(
    userId: string,
    dto: VerifyEmailRequestDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User account not found.');
    }

    const targetEmail = dto.email?.trim().toLowerCase() || user.email;
    if (!targetEmail) {
      throw new BadRequestException(
        'No email address is associated with this account.',
      );
    }

    if (user.emailVerifiedAt && user.email === targetEmail) {
      return { message: 'Email address is already verified.' };
    }

    await this.issueEmailVerificationToken(user.id, targetEmail);
    return {
      message:
        'Verification instructions have been sent to your email address.',
    };
  }

  async confirmEmailVerification(
    dto: VerifyEmailConfirmDto,
  ): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.token.trim());
    const record = await this.prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !record ||
      record.purpose !== AuthTokenPurpose.EMAIL_VERIFY ||
      record.usedAt ||
      record.expiresAt <= new Date()
    ) {
      throw new BadRequestException(
        'Invalid or expired email verification token.',
      );
    }

    await this.prisma.$transaction([
      this.prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          emailVerifiedAt: new Date(),
          ...(record.destination && !record.user.email
            ? { email: record.destination }
            : {}),
        },
      }),
    ]);

    return { message: 'Email address verified successfully.' };
  }

  async requestPhoneVerification(
    userId: string,
    dto: VerifyPhoneRequestDto,
  ): Promise<{ message: string; providerConfigured: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User account not found.');
    }

    const targetPhone = dto.phone?.trim() || user.phone;
    if (!targetPhone) {
      throw new BadRequestException(
        'No phone number is associated with this account.',
      );
    }

    await this.issuePhoneVerificationCode(user.id, targetPhone);
    return {
      message: 'A verification code has been dispatched to your phone number.',
      providerConfigured: this.notifications.isSmsProviderConfigured(),
    };
  }

  async confirmPhoneVerification(
    userId: string,
    dto: VerifyPhoneConfirmDto,
  ): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.code.trim());
    const record = await this.prisma.authToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !record ||
      record.userId !== userId ||
      record.purpose !== AuthTokenPurpose.PHONE_VERIFY ||
      record.usedAt ||
      record.expiresAt <= new Date()
    ) {
      throw new BadRequestException(
        'Invalid or expired phone verification code.',
      );
    }

    await this.prisma.$transaction([
      this.prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: {
          phoneVerifiedAt: new Date(),
          ...(record.destination && !record.user.phone
            ? { phone: record.destination }
            : {}),
        },
      }),
    ]);

    return { message: 'Phone number verified successfully.' };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const raw = dto.identifier.trim();
    const isEmail = raw.includes('@');
    const normalized = isEmail ? raw.toLowerCase() : raw;

    const user = await this.prisma.user.findFirst({
      where: isEmail ? { email: normalized } : { phone: normalized },
    });

    if (
      user &&
      !user.deletedAt &&
      user.accountStatus === AccountStatus.ACTIVE
    ) {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = this.hashToken(rawToken);
      const expiresAt = new Date(
        Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
      );

      await this.prisma.authToken.create({
        data: {
          userId: user.id,
          purpose: AuthTokenPurpose.PASSWORD_RESET,
          destination: isEmail ? user.email : user.phone,
          tokenHash,
          expiresAt,
        },
      });

      if (isEmail && user.email) {
        const frontendOrigin = this.config
          .get<string>('CORS_ORIGIN', 'http://localhost:5173')
          .split(',')[0]
          .trim();
        const resetUrl = `${frontendOrigin}/reset-password?token=${rawToken}`;
        const template = buildPasswordResetEmailTemplate({
          recipientName: user.firstName,
          resetUrl,
          expiresMinutes: PASSWORD_RESET_TTL_MINUTES,
        });
        await this.notifications.sendEmail({
          to: user.email,
          toName: user.firstName ?? undefined,
          subject: template.subject,
          html: template.htmlContent,
          text: template.textContent,
        });
      } else if (user.phone) {
        await this.notifications.sendSms({
          to: user.phone,
          message: `TRENDY password reset token (valid 30m): ${rawToken}`,
        });
      }
    }

    // Never reveal whether an account exists.
    return {
      message:
        'If an account matches that contact, password reset instructions have been sent.',
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.token.trim());
    const record = await this.prisma.authToken.findUnique({
      where: { tokenHash },
    });

    if (
      !record ||
      record.purpose !== AuthTokenPurpose.PASSWORD_RESET ||
      record.usedAt ||
      record.expiresAt <= new Date()
    ) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return {
      message:
        'Your password has been reset. Please sign in with your new password.',
    };
  }

  private async issueEmailVerificationToken(
    userId: string,
    email: string,
  ): Promise<void> {
    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(
      Date.now() + EMAIL_VERIFY_TTL_MINUTES * 60 * 1000,
    );

    await this.prisma.authToken.create({
      data: {
        userId,
        purpose: AuthTokenPurpose.EMAIL_VERIFY,
        destination: email,
        tokenHash,
        expiresAt,
      },
    });

    const frontendOrigin = this.config
      .get<string>('CORS_ORIGIN', 'http://localhost:5173')
      .split(',')[0]
      .trim();
    const verifyUrl = `${frontendOrigin}/verify-email?token=${rawToken}`;
    const template = buildVerificationEmailTemplate({
      verifyUrl,
      expiresHours: EMAIL_VERIFY_TTL_MINUTES / 60,
    });
    await this.notifications.sendEmail({
      to: email,
      subject: template.subject,
      html: template.htmlContent,
      text: template.textContent,
    });
  }

  private async issuePhoneVerificationCode(
    userId: string,
    phone: string,
  ): Promise<void> {
    const code = String(randomInt(100000, 999999));
    const tokenHash = this.hashToken(code);
    const expiresAt = new Date(
      Date.now() + PHONE_VERIFY_TTL_MINUTES * 60 * 1000,
    );

    await this.prisma.authToken.create({
      data: {
        userId,
        purpose: AuthTokenPurpose.PHONE_VERIFY,
        destination: phone,
        tokenHash,
        expiresAt,
      },
    });

    await this.notifications.sendSms({
      to: phone,
      message: `Your TRENDY verification code is ${code}. It expires in 15 minutes.`,
    });
  }

  private async createSessionTokens(
    user: User,
    ctx: SessionClientContext,
  ): Promise<AuthSessionResult> {
    const rawRefreshToken = randomBytes(48).toString('hex');
    const refreshTokenHash = this.hashToken(rawRefreshToken);
    const ttlDays = Number(
      this.config.get<string>('REFRESH_TOKEN_TTL_DAYS', '30'),
    );
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: refreshTokenHash,
        expiresAt,
        userAgent: ctx.userAgent?.slice(0, 512) || null,
        ipAddress: ctx.ipAddress?.slice(0, 64) || null,
      },
    });

    const secret = this.config.get<string>('JWT_ACCESS_SECRET');
    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET environment variable is required.');
    }

    const expiresIn = this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m');
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
      sessionId: session.id,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret,
      expiresIn: expiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: this.sanitizeUser(user),
    };
  }

  private sanitizeUser(
    user: User & { avatarMedia?: { url: string } | null },
  ): SanitizedUser {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      accountStatus: user.accountStatus,
      emailVerifiedAt: user.emailVerifiedAt,
      phoneVerifiedAt: user.phoneVerifiedAt,
      ageVerificationStatus: user.ageVerificationStatus,
      avatarUrl: user.avatarMedia?.url ?? null,
      createdAt: user.createdAt,
    };
  }

  private hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }
}
