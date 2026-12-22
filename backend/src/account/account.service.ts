import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  MediaVisibility,
  Prisma,
  type CustomerAddress,
  type CustomerPreference,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { MediaService, type UploadedImageFile } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AddWishlistItemDto,
  ChangePasswordDto,
  CreateAddressDto,
  UpdateAddressDto,
  UpdatePreferencesDto,
  UpdateProfileDto,
} from './dto/account.dto';

const BCRYPT_ROUNDS = 12;

export interface CustomerProfileView {
  id: string;
  email: string | null;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  role: string;
  accountStatus: string;
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  ageVerificationStatus: string;
  avatarUrl: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
}

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService,
  ) {}

  async getDashboard(userId: string) {
    const [
      profile,
      preferences,
      defaultAddress,
      addressCount,
      wishlist,
      activeSessions,
    ] = await Promise.all([
      this.getProfile(userId),
      this.getPreferences(userId),
      this.prisma.customerAddress.findFirst({
        where: { userId, isDefault: true },
      }),
      this.prisma.customerAddress.count({ where: { userId } }),
      this.prisma.wishlist.findUnique({
        where: { userId },
        select: { _count: { select: { items: true } } },
      }),
      this.prisma.session.count({
        where: {
          userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      }),
    ]);

    return {
      profile,
      preferences,
      defaultAddress,
      counts: {
        addresses: addressCount,
        wishlist: wishlist?._count.items ?? 0,
        activeSessions,
      },
    };
  }

  async getProfile(userId: string): Promise<CustomerProfileView> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        role: true,
        accountStatus: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        ageVerificationStatus: true,
        lastLoginAt: true,
        createdAt: true,
        deletedAt: true,
        avatarMedia: {
          select: { url: true },
        },
      },
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException('Account not found.');
    }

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
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<CustomerProfileView> {
    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, phone: true, deletedAt: true },
    });

    if (!current || current.deletedAt) {
      throw new NotFoundException('Account not found.');
    }

    const nextEmail =
      dto.email !== undefined
        ? dto.email
          ? dto.email.trim().toLowerCase()
          : null
        : current.email;
    const nextPhone =
      dto.phone !== undefined
        ? dto.phone
          ? dto.phone.trim()
          : null
        : current.phone;

    if (!nextEmail && !nextPhone) {
      throw new BadRequestException(
        'Your account must keep at least an email address or a phone number.',
      );
    }

    const emailChanged = dto.email !== undefined && nextEmail !== current.email;
    const phoneChanged = dto.phone !== undefined && nextPhone !== current.phone;

    if (emailChanged && nextEmail) {
      const existingEmail = await this.prisma.user.findFirst({
        where: { email: nextEmail, NOT: { id: userId } },
        select: { id: true },
      });
      if (existingEmail) {
        throw new ConflictException(
          'An account with this email address already exists.',
        );
      }
    }

    if (phoneChanged && nextPhone) {
      const existingPhone = await this.prisma.user.findFirst({
        where: { phone: nextPhone, NOT: { id: userId } },
        select: { id: true },
      });
      if (existingPhone) {
        throw new ConflictException(
          'An account with this phone number already exists.',
        );
      }
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.firstName !== undefined) {
      data.firstName = dto.firstName ? dto.firstName.trim() : null;
    }
    if (dto.lastName !== undefined) {
      data.lastName = dto.lastName ? dto.lastName.trim() : null;
    }
    if (emailChanged) {
      data.email = nextEmail;
      data.emailVerifiedAt = null;
    }
    if (phoneChanged) {
      data.phone = nextPhone;
      data.phoneVerifiedAt = null;
    }

    await this.prisma.user.update({
      where: { id: userId },
      data,
    });

    return this.getProfile(userId);
  }

  async uploadAvatar(
    userId: string,
    file: UploadedImageFile | undefined,
  ): Promise<CustomerProfileView> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarMediaId: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException('Account not found.');
    }

    const media = await this.mediaService.uploadImage(
      userId,
      file,
      'avatars',
      MediaVisibility.PUBLIC,
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarMediaId: media.id },
    });

    if (user.avatarMediaId && user.avatarMediaId !== media.id) {
      await this.mediaService.deleteMedia(user.avatarMediaId, userId);
    }

    return this.getProfile(userId);
  }

  async removeAvatar(userId: string): Promise<CustomerProfileView> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarMediaId: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException('Account not found.');
    }

    if (user.avatarMediaId) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { avatarMediaId: null },
      });
      await this.mediaService.deleteMedia(user.avatarMediaId, userId);
    }

    return this.getProfile(userId);
  }

  async listAddresses(userId: string): Promise<CustomerAddress[]> {
    return this.prisma.customerAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async createAddress(
    userId: string,
    dto: CreateAddressDto,
  ): Promise<CustomerAddress> {
    const existingCount = await this.prisma.customerAddress.count({
      where: { userId },
    });
    const shouldBeDefault = existingCount === 0 || Boolean(dto.isDefault);

    return this.prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          userId,
          label: dto.label.trim(),
          recipientName: dto.recipientName.trim(),
          phone: dto.phone.trim(),
          country: dto.country?.trim() || 'Rwanda',
          province: dto.province.trim(),
          district: dto.district.trim(),
          sector: dto.sector?.trim() || null,
          streetAddress: dto.streetAddress.trim(),
          deliveryInstructions: dto.deliveryInstructions?.trim() || null,
          isDefault: shouldBeDefault,
        },
      });
    });
  }

  async updateAddress(
    userId: string,
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<CustomerAddress> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Delivery address not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.customerAddress.updateMany({
          where: { userId, isDefault: true, NOT: { id: addressId } },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.update({
        where: { id: addressId },
        data: {
          ...(dto.label !== undefined ? { label: dto.label.trim() } : {}),
          ...(dto.recipientName !== undefined
            ? { recipientName: dto.recipientName.trim() }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.country !== undefined
            ? { country: dto.country.trim() || 'Rwanda' }
            : {}),
          ...(dto.province !== undefined
            ? { province: dto.province.trim() }
            : {}),
          ...(dto.district !== undefined
            ? { district: dto.district.trim() }
            : {}),
          ...(dto.sector !== undefined
            ? { sector: dto.sector ? dto.sector.trim() : null }
            : {}),
          ...(dto.streetAddress !== undefined
            ? { streetAddress: dto.streetAddress.trim() }
            : {}),
          ...(dto.deliveryInstructions !== undefined
            ? {
                deliveryInstructions: dto.deliveryInstructions
                  ? dto.deliveryInstructions.trim()
                  : null,
              }
            : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });
  }

  async setDefaultAddress(
    userId: string,
    addressId: string,
  ): Promise<CustomerAddress> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Delivery address not found.');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.customerAddress.updateMany({
        where: { userId, isDefault: true, NOT: { id: addressId } },
        data: { isDefault: false },
      });

      return tx.customerAddress.update({
        where: { id: addressId },
        data: { isDefault: true },
      });
    });
  }

  async deleteAddress(
    userId: string,
    addressId: string,
  ): Promise<{ message: string }> {
    const existing = await this.prisma.customerAddress.findFirst({
      where: { id: addressId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Delivery address not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.customerAddress.delete({ where: { id: addressId } });

      if (existing.isDefault) {
        const nextDefault = await tx.customerAddress.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
        if (nextDefault) {
          await tx.customerAddress.update({
            where: { id: nextDefault.id },
            data: { isDefault: true },
          });
        }
      }
    });

    return { message: 'Delivery address deleted.' };
  }

  async getPreferences(userId: string): Promise<CustomerPreference> {
    const existing = await this.prisma.customerPreference.findUnique({
      where: { userId },
    });

    if (existing) {
      return existing;
    }

    return this.prisma.customerPreference.create({
      data: { userId },
    });
  }

  async updatePreferences(
    userId: string,
    dto: UpdatePreferencesDto,
  ): Promise<CustomerPreference> {
    return this.prisma.customerPreference.upsert({
      where: { userId },
      create: {
        userId,
        ...(dto.preferredLanguage !== undefined
          ? { preferredLanguage: dto.preferredLanguage }
          : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.discreetPackaging !== undefined
          ? { discreetPackaging: dto.discreetPackaging }
          : {}),
        ...(dto.discreetBilling !== undefined
          ? { discreetBilling: dto.discreetBilling }
          : {}),
        ...(dto.emailNotifications !== undefined
          ? { emailNotifications: dto.emailNotifications }
          : {}),
        ...(dto.smsNotifications !== undefined
          ? { smsNotifications: dto.smsNotifications }
          : {}),
        ...(dto.marketingOptIn !== undefined
          ? { marketingOptIn: dto.marketingOptIn }
          : {}),
      },
      update: {
        ...(dto.preferredLanguage !== undefined
          ? { preferredLanguage: dto.preferredLanguage }
          : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.discreetPackaging !== undefined
          ? { discreetPackaging: dto.discreetPackaging }
          : {}),
        ...(dto.discreetBilling !== undefined
          ? { discreetBilling: dto.discreetBilling }
          : {}),
        ...(dto.emailNotifications !== undefined
          ? { emailNotifications: dto.emailNotifications }
          : {}),
        ...(dto.smsNotifications !== undefined
          ? { smsNotifications: dto.smsNotifications }
          : {}),
        ...(dto.marketingOptIn !== undefined
          ? { marketingOptIn: dto.marketingOptIn }
          : {}),
      },
    });
  }

  async getWishlist(userId: string) {
    const wishlist = await this.prisma.wishlist.upsert({
      where: { userId },
      create: { userId },
      update: {},
      include: {
        items: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    return {
      id: wishlist.id,
      items: wishlist.items,
    };
  }

  async addToWishlist(userId: string, dto: AddWishlistItemDto) {
    const wishlist = await this.prisma.wishlist.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });

    return this.prisma.wishlistItem.upsert({
      where: {
        wishlistId_productId: {
          wishlistId: wishlist.id,
          productId: dto.productId.trim(),
        },
      },
      create: {
        wishlistId: wishlist.id,
        productId: dto.productId.trim(),
        productSlug: dto.productSlug?.trim() || null,
        productName: dto.productName.trim(),
        productImageUrl: dto.productImageUrl?.trim() || null,
        categoryName: dto.categoryName?.trim() || null,
        priceRwf: dto.priceRwf ?? null,
      },
      update: {
        productSlug: dto.productSlug?.trim() || null,
        productName: dto.productName.trim(),
        productImageUrl: dto.productImageUrl?.trim() || null,
        categoryName: dto.categoryName?.trim() || null,
        priceRwf: dto.priceRwf ?? null,
      },
    });
  }

  async removeFromWishlist(
    userId: string,
    productId: string,
  ): Promise<{ message: string }> {
    const wishlist = await this.prisma.wishlist.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!wishlist) {
      throw new NotFoundException('Wishlist item not found.');
    }

    const result = await this.prisma.wishlistItem.deleteMany({
      where: {
        wishlistId: wishlist.id,
        productId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException('Wishlist item not found.');
    }

    return { message: 'Removed from wishlist.' };
  }

  async listActiveSessions(userId: string, currentSessionId: string) {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revokeSession(
    userId: string,
    sessionId: string,
    currentSessionId: string,
  ): Promise<{ message: string }> {
    if (sessionId === currentSessionId) {
      throw new BadRequestException(
        'Use Sign Out to end your current session.',
      );
    }

    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId, revokedAt: null },
      select: { id: true },
    });

    if (!session) {
      throw new NotFoundException('Active session not found.');
    }

    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });

    return { message: 'Session revoked.' };
  }

  async revokeOtherSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<{ message: string; revokedCount: number }> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        id: { not: currentSessionId },
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });

    return {
      message: 'All other sessions have been signed out.',
      revokedCount: result.count,
    };
  }

  async changePassword(
    userId: string,
    currentSessionId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException('Account not found.');
    }

    const matches = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    const nextHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: nextHash },
      }),
      this.prisma.session.updateMany({
        where: {
          userId,
          id: { not: currentSessionId },
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Password updated successfully.' };
  }
}
