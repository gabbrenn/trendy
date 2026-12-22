import { Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminUsersQueryDto } from './dto/admin-users-query.dto';

const SANITIZED_ADMIN_USER_SELECT = {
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
  avatarMedia: {
    select: { url: true },
  },
  _count: {
    select: {
      addresses: true,
      sessions: true,
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardSummary() {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const now = new Date();

    const [
      totalUsers,
      customers,
      independentSellers,
      platformAdmins,
      activeUsers,
      suspendedUsers,
      deactivatedUsers,
      verifiedEmails,
      verifiedPhones,
      newLast30Days,
      activeSessions,
      savedAddresses,
      wishlists,
      uploadedMedia,
      recentUsers,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null } }),
      this.prisma.user.count({
        where: { deletedAt: null, role: UserRole.CUSTOMER },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, role: UserRole.INDEPENDENT_SELLER },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, role: UserRole.PLATFORM_ADMIN },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, accountStatus: AccountStatus.ACTIVE },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, accountStatus: AccountStatus.SUSPENDED },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, accountStatus: AccountStatus.DEACTIVATED },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, emailVerifiedAt: { not: null } },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, phoneVerifiedAt: { not: null } },
      }),
      this.prisma.user.count({
        where: { deletedAt: null, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.session.count({
        where: { revokedAt: null, expiresAt: { gt: now } },
      }),
      this.prisma.customerAddress.count(),
      this.prisma.wishlist.count(),
      this.prisma.media.count(),
      this.prisma.user.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 5,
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
          lastLoginAt: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      users: {
        total: totalUsers,
        customers,
        independentSellers,
        platformAdmins,
        active: activeUsers,
        suspended: suspendedUsers,
        deactivated: deactivatedUsers,
        verifiedEmails,
        verifiedPhones,
        newLast30Days,
      },
      activity: {
        activeSessions,
        savedAddresses,
        wishlists,
        uploadedMedia,
      },
      recentUsers,
    };
  }

  async listCustomers(query: AdminUsersQueryDto) {
    return this.listUsersByRole(UserRole.CUSTOMER, query);
  }

  async listSellers(query: AdminUsersQueryDto) {
    return this.listUsersByRole(UserRole.INDEPENDENT_SELLER, query);
  }

  async getUserDetails(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        ...SANITIZED_ADMIN_USER_SELECT,
        wishlist: {
          select: {
            _count: { select: { items: true } },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    const activeSessions = await this.prisma.session.count({
      where: {
        userId: user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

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
      counts: {
        addresses: user._count.addresses,
        activeSessions,
        wishlistItems: user.wishlist?._count.items ?? 0,
      },
    };
  }

  private async listUsersByRole(role: UserRole, query: AdminUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      role,
      ...(query.status ? { accountStatus: query.status } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { firstName: { contains: search, mode: 'insensitive' } },
              { lastName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: SANITIZED_ADMIN_USER_SELECT,
      }),
    ]);

    return {
      items: rows.map((user) => ({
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
        addressCount: user._count.addresses,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}
