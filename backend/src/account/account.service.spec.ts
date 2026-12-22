import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AccountStatus,
  AgeVerificationStatus,
  MediaVisibility,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type { MediaService } from '../media/media.service';
import type { PrismaService } from '../prisma/prisma.service';
import { AccountService } from './account.service';

describe('AccountService', () => {
  let service: AccountService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    customerAddress: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      delete: jest.Mock;
    };
    customerPreference: {
      findUnique: jest.Mock;
      create: jest.Mock;
      upsert: jest.Mock;
    };
    wishlist: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
    };
    wishlistItem: {
      upsert: jest.Mock;
      deleteMany: jest.Mock;
    };
    session: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let mediaService: {
    uploadImage: jest.Mock;
    deleteMedia: jest.Mock;
  };

  const baseUser = {
    id: 'user-1',
    email: 'alice@example.com',
    phone: '+250788123456',
    passwordHash: '',
    firstName: 'Alice',
    lastName: 'Mugisha',
    role: UserRole.CUSTOMER,
    avatarMediaId: null as string | null,
    accountStatus: AccountStatus.ACTIVE,
    emailVerifiedAt: new Date(),
    phoneVerifiedAt: null,
    ageVerificationStatus: AgeVerificationStatus.NOT_STARTED,
    lastLoginAt: new Date(),
    createdAt: new Date(),
    deletedAt: null,
    avatarMedia: null as { url: string } | null,
  };

  beforeEach(async () => {
    baseUser.passwordHash = await bcrypt.hash('StrongPass123!', 4);

    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      customerAddress: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      customerPreference: {
        findUnique: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
      },
      wishlist: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      wishlistItem: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      session: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: typeof prisma) => unknown)(prisma);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    mediaService = {
      uploadImage: jest.fn(),
      deleteMedia: jest.fn().mockResolvedValue(undefined),
    };

    service = new AccountService(
      prisma as unknown as PrismaService,
      mediaService as unknown as MediaService,
    );
  });

  describe('getProfile & updateProfile', () => {
    it('returns sanitized customer profile without sensitive fields', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...baseUser });

      const profile = await service.getProfile('user-1');

      expect(profile.id).toBe('user-1');
      expect(profile.email).toBe('alice@example.com');
      expect(profile).not.toHaveProperty('passwordHash');
    });

    it('throws BadRequestException if update removes both email and phone', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...baseUser });

      await expect(
        service.updateProfile('user-1', { email: null, phone: null }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws ConflictException when changing email to one already used by another user', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...baseUser });
      prisma.user.findFirst.mockResolvedValue({ id: 'other-user' });

      await expect(
        service.updateProfile('user-1', { email: 'taken@example.com' }),
      ).rejects.toThrow(ConflictException);
    });

    it('uploads new avatar and deletes previous avatar media', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce({
          id: 'user-1',
          avatarMediaId: 'old-media',
          deletedAt: null,
        })
        .mockResolvedValueOnce({
          ...baseUser,
          avatarMediaId: 'new-media',
          avatarMedia: { url: '/api/media/new-media' },
        });
      mediaService.uploadImage.mockResolvedValue({
        id: 'new-media',
        url: '/api/media/new-media',
        visibility: MediaVisibility.PUBLIC,
      });

      const file = {
        originalname: 'avatar.png',
        mimetype: 'image/png',
        size: 1024,
        buffer: Buffer.from('fake-png'),
      };

      const updated = await service.uploadAvatar('user-1', file);

      expect(mediaService.uploadImage).toHaveBeenCalledWith(
        'user-1',
        file,
        'avatars',
        MediaVisibility.PUBLIC,
      );
      expect(mediaService.deleteMedia).toHaveBeenCalledWith(
        'old-media',
        'user-1',
      );
      expect(updated.avatarUrl).toBe('/api/media/new-media');
    });
  });

  describe('addresses', () => {
    it('sets first created address as default automatically', async () => {
      prisma.customerAddress.count.mockResolvedValue(0);
      prisma.customerAddress.create.mockResolvedValue({
        id: 'addr-1',
        userId: 'user-1',
        label: 'Home',
        isDefault: true,
      });

      const created = await service.createAddress('user-1', {
        label: 'Home',
        recipientName: 'Alice Mugisha',
        phone: '+250788123456',
        province: 'Kigali',
        district: 'Gasabo',
        streetAddress: 'KG 12 Ave',
      });

      expect(prisma.customerAddress.updateMany).toHaveBeenCalled();
      expect(created.isDefault).toBe(true);
    });

    it('prevents updating an address not owned by the customer', async () => {
      prisma.customerAddress.findFirst.mockResolvedValue(null);

      await expect(
        service.updateAddress('user-2', 'addr-1', { label: 'Office' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('promotes next address to default when deleting the default address', async () => {
      prisma.customerAddress.findFirst
        .mockResolvedValueOnce({
          id: 'addr-1',
          userId: 'user-1',
          isDefault: true,
        })
        .mockResolvedValueOnce({
          id: 'addr-2',
          userId: 'user-1',
          isDefault: false,
        });

      await service.deleteAddress('user-1', 'addr-1');

      expect(prisma.customerAddress.delete).toHaveBeenCalledWith({
        where: { id: 'addr-1' },
      });
      expect(prisma.customerAddress.update).toHaveBeenCalledWith({
        where: { id: 'addr-2' },
        data: { isDefault: true },
      });
    });
  });

  describe('wishlist & preferences', () => {
    it('adds item to customer wishlist idempotently', async () => {
      prisma.wishlist.upsert.mockResolvedValue({
        id: 'wish-1',
        userId: 'user-1',
      });
      prisma.wishlistItem.upsert.mockResolvedValue({
        id: 'item-1',
        wishlistId: 'wish-1',
        productId: 'prod-1',
        productName: 'Premium Vibrator',
      });

      const item = await service.addToWishlist('user-1', {
        productId: 'prod-1',
        productName: 'Premium Vibrator',
        priceRwf: 25000,
      });

      expect(item.productId).toBe('prod-1');
    });

    it('throws NotFoundException when removing missing wishlist item', async () => {
      prisma.wishlist.findUnique.mockResolvedValue({ id: 'wish-1' });
      prisma.wishlistItem.deleteMany.mockResolvedValue({ count: 0 });

      await expect(
        service.removeFromWishlist('user-1', 'missing-prod'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('security', () => {
    it('rejects changePassword when currentPassword is incorrect', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...baseUser });

      await expect(
        service.changePassword('user-1', 'sess-1', {
          currentPassword: 'WrongPassword1!',
          newPassword: 'NewStrongPass123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('updates password and revokes other sessions on changePassword', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...baseUser });
      prisma.user.update.mockResolvedValue({ ...baseUser });
      prisma.session.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.changePassword('user-1', 'sess-1', {
        currentPassword: 'StrongPass123!',
        newPassword: 'NewStrongPass123!',
      });

      expect(result.message).toContain('Password updated');
      expect(prisma.session.updateMany).toHaveBeenCalled();
    });
  });
});
