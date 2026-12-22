import { NotFoundException } from '@nestjs/common';
import { AccountStatus, AgeVerificationStatus, UserRole } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: {
    user: {
      count: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    session: {
      count: jest.Mock;
    };
    customerAddress: {
      count: jest.Mock;
    };
    wishlist: {
      count: jest.Mock;
    };
    media: {
      count: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      user: {
        count: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      session: {
        count: jest.fn(),
      },
      customerAddress: {
        count: jest.fn(),
      },
      wishlist: {
        count: jest.fn(),
      },
      media: {
        count: jest.fn(),
      },
    };

    service = new AdminService(prisma as unknown as PrismaService);
  });

  it('returns real dashboard summary counts and recent users', async () => {
    prisma.user.count
      .mockResolvedValueOnce(12)
      .mockResolvedValueOnce(9)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(11)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(7)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(5);
    prisma.session.count.mockResolvedValue(4);
    prisma.customerAddress.count.mockResolvedValue(6);
    prisma.wishlist.count.mockResolvedValue(3);
    prisma.media.count.mockResolvedValue(2);
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'u-1',
        email: 'alice@example.com',
        phone: null,
        firstName: 'Alice',
        lastName: 'Uwase',
        role: UserRole.CUSTOMER,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: null,
        phoneVerifiedAt: null,
        lastLoginAt: new Date(),
        createdAt: new Date(),
      },
    ]);

    const summary = await service.getDashboardSummary();

    expect(summary.users.total).toBe(12);
    expect(summary.users.customers).toBe(9);
    expect(summary.users.independentSellers).toBe(2);
    expect(summary.activity.activeSessions).toBe(4);
    expect(summary.recentUsers).toHaveLength(1);
  });

  it('paginates and searches customer accounts', async () => {
    prisma.user.count.mockResolvedValue(1);
    prisma.user.findMany.mockResolvedValue([
      {
        id: 'cust-1',
        email: 'alice@example.com',
        phone: '+250788123456',
        firstName: 'Alice',
        lastName: 'Mugisha',
        role: UserRole.CUSTOMER,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: null,
        phoneVerifiedAt: null,
        ageVerificationStatus: AgeVerificationStatus.NOT_STARTED,
        lastLoginAt: null,
        createdAt: new Date(),
        avatarMedia: null,
        _count: { addresses: 2, sessions: 1 },
      },
    ]);

    const result = await service.listCustomers({
      search: 'alice',
      page: 1,
      limit: 10,
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].addressCount).toBe(2);
    expect(result.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    });
  });

  it('throws NotFoundException when user details do not exist', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(service.getUserDetails('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});
