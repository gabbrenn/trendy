import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Prisma,
  SellerApplicationStatus,
  SellerStatus,
  SellerType,
  UserRole,
} from '@prisma/client';
import {
  buildSellerApplicationApprovedTemplate,
  buildSellerApplicationRejectedTemplate,
  buildSellerApplicationSubmittedTemplate,
} from '../mail/email-templates';
import { EmailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  RejectSellerApplicationDto,
  ReviewSellerApplicationsQueryDto,
  SubmitSellerApplicationDto,
} from './dto/seller.dto';

@Injectable()
export class SellerService {
  private readonly logger = new Logger(SellerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  async getMyOnboardingStatus(userId: string) {
    const [seller, latestApplication] = await Promise.all([
      this.prisma.seller.findUnique({
        where: { ownerUserId: userId },
      }),
      this.prisma.sellerApplication.findFirst({
        where: { userId },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);

    return {
      hasSellerAccount: Boolean(seller),
      seller,
      application: latestApplication,
    };
  }

  async submitApplication(userId: string, dto: SubmitSellerApplicationDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      throw new NotFoundException('Account not found.');
    }

    if (user.role !== UserRole.CUSTOMER) {
      throw new ConflictException(
        'Only customer accounts can submit a seller application.',
      );
    }

    const existingSeller = await this.prisma.seller.findUnique({
      where: { ownerUserId: userId },
      select: { id: true },
    });
    if (existingSeller) {
      throw new ConflictException(
        'You already have an approved Independent Seller store.',
      );
    }

    const activeApplication = await this.prisma.sellerApplication.findFirst({
      where: {
        userId,
        status: {
          in: [
            SellerApplicationStatus.PENDING,
            SellerApplicationStatus.APPROVED,
          ],
        },
      },
      select: { id: true, status: true },
    });
    if (activeApplication) {
      throw new ConflictException(
        activeApplication.status === SellerApplicationStatus.PENDING
          ? 'You already have a pending seller application under review.'
          : 'Your seller application has already been approved.',
      );
    }

    const storeSlug = await this.generateUniqueStoreSlug(dto.storeName);

    const application = await this.prisma.sellerApplication.create({
      data: {
        userId,
        status: SellerApplicationStatus.PENDING,
        applicantFullName: dto.applicantFullName.trim(),
        businessName: dto.businessName?.trim() || null,
        storeName: dto.storeName.trim(),
        storeSlug,
        storeDescription: dto.storeDescription.trim(),
        businessCategory: dto.businessCategory.trim(),
        contactEmail: dto.contactEmail.trim().toLowerCase(),
        contactPhone: dto.contactPhone.trim(),
        city: dto.city.trim(),
        district: dto.district.trim(),
        nationalIdOrTin: dto.nationalIdOrTin?.trim() || null,
        notes: dto.notes?.trim() || null,
      },
    });

    await this.sendOnboardingEmailSafely(
      buildSellerApplicationSubmittedTemplate({
        applicantName: application.applicantFullName,
        storeName: application.storeName,
        statusUrl: `${this.getFrontendOrigin()}/sell`,
      }),
      application.contactEmail,
      application.applicantFullName,
    );

    return application;
  }

  async resubmitApplication(
    userId: string,
    applicationId: string,
    dto: SubmitSellerApplicationDto,
  ) {
    const existing = await this.prisma.sellerApplication.findFirst({
      where: { id: applicationId, userId },
    });

    if (!existing) {
      throw new NotFoundException('Seller application not found.');
    }

    if (existing.status !== SellerApplicationStatus.REJECTED) {
      throw new BadRequestException(
        'Only rejected applications can be updated and resubmitted.',
      );
    }

    const storeSlug =
      existing.storeName.trim().toLowerCase() ===
      dto.storeName.trim().toLowerCase()
        ? existing.storeSlug
        : await this.generateUniqueStoreSlug(dto.storeName);

    const updated = await this.prisma.sellerApplication.update({
      where: { id: existing.id },
      data: {
        status: SellerApplicationStatus.PENDING,
        applicantFullName: dto.applicantFullName.trim(),
        businessName: dto.businessName?.trim() || null,
        storeName: dto.storeName.trim(),
        storeSlug,
        storeDescription: dto.storeDescription.trim(),
        businessCategory: dto.businessCategory.trim(),
        contactEmail: dto.contactEmail.trim().toLowerCase(),
        contactPhone: dto.contactPhone.trim(),
        city: dto.city.trim(),
        district: dto.district.trim(),
        nationalIdOrTin: dto.nationalIdOrTin?.trim() || null,
        notes: dto.notes?.trim() || null,
        rejectionReason: null,
        reviewedById: null,
        reviewedAt: null,
        submittedAt: new Date(),
      },
    });

    await this.sendOnboardingEmailSafely(
      buildSellerApplicationSubmittedTemplate({
        applicantName: updated.applicantFullName,
        storeName: updated.storeName,
        statusUrl: `${this.getFrontendOrigin()}/sell`,
      }),
      updated.contactEmail,
      updated.applicantFullName,
    );

    return updated;
  }

  async listApplicationsForAdmin(query: ReviewSellerApplicationsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.SellerApplicationWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { storeName: { contains: search, mode: 'insensitive' } },
              { applicantFullName: { contains: search, mode: 'insensitive' } },
              { businessName: { contains: search, mode: 'insensitive' } },
              { contactEmail: { contains: search, mode: 'insensitive' } },
              { contactPhone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.sellerApplication.count({ where }),
      this.prisma.sellerApplication.findMany({
        where,
        orderBy: [{ submittedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: {
            select: {
              id: true,
              email: true,
              phone: true,
              firstName: true,
              lastName: true,
              role: true,
              accountStatus: true,
            },
          },
          reviewedBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
        },
      }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getApplicationForAdmin(applicationId: string) {
    const application = await this.prisma.sellerApplication.findUnique({
      where: { id: applicationId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            firstName: true,
            lastName: true,
            role: true,
            accountStatus: true,
            createdAt: true,
          },
        },
        reviewedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        seller: true,
      },
    });

    if (!application) {
      throw new NotFoundException('Seller application not found.');
    }

    return application;
  }

  async approveApplication(adminUserId: string, applicationId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const application = await tx.sellerApplication.findUnique({
        where: { id: applicationId },
      });

      if (!application) {
        throw new NotFoundException('Seller application not found.');
      }

      if (application.userId === adminUserId) {
        throw new ForbiddenException(
          'Administrators cannot approve their own seller application.',
        );
      }

      if (application.status !== SellerApplicationStatus.PENDING) {
        throw new BadRequestException(
          'Only pending applications can be approved.',
        );
      }

      const now = new Date();
      let seller = await tx.seller.findUnique({
        where: { ownerUserId: application.userId },
      });

      if (seller) {
        seller = await tx.seller.update({
          where: { id: seller.id },
          data: {
            status: SellerStatus.ACTIVE,
            approvedAt: seller.approvedAt ?? now,
          },
        });
      } else {
        const uniqueSlug = await this.ensureUniqueSellerSlugInTx(
          tx,
          application.storeSlug,
        );
        seller = await tx.seller.create({
          data: {
            ownerUserId: application.userId,
            type: SellerType.INDEPENDENT,
            status: SellerStatus.ACTIVE,
            storeName: application.storeName,
            slug: uniqueSlug,
            description: application.storeDescription,
            businessName: application.businessName,
            businessEmail: application.contactEmail,
            businessPhone: application.contactPhone,
            city: application.city,
            district: application.district,
            approvedAt: now,
          },
        });
      }

      await tx.user.update({
        where: { id: application.userId },
        data: { role: UserRole.INDEPENDENT_SELLER },
      });

      const updatedApplication = await tx.sellerApplication.update({
        where: { id: application.id },
        data: {
          status: SellerApplicationStatus.APPROVED,
          sellerId: seller.id,
          reviewedById: adminUserId,
          reviewedAt: now,
          rejectionReason: null,
        },
        include: {
          seller: true,
        },
      });

      return updatedApplication;
    });

    await this.sendOnboardingEmailSafely(
      buildSellerApplicationApprovedTemplate({
        applicantName: result.applicantFullName,
        storeName: result.storeName,
        dashboardUrl: `${this.getFrontendOrigin()}/seller`,
      }),
      result.contactEmail,
      result.applicantFullName,
    );

    return result;
  }

  async rejectApplication(
    adminUserId: string,
    applicationId: string,
    dto: RejectSellerApplicationDto,
  ) {
    const application = await this.prisma.sellerApplication.findUnique({
      where: { id: applicationId },
    });

    if (!application) {
      throw new NotFoundException('Seller application not found.');
    }

    if (application.userId === adminUserId) {
      throw new ForbiddenException(
        'Administrators cannot review their own seller application.',
      );
    }

    if (application.status !== SellerApplicationStatus.PENDING) {
      throw new BadRequestException(
        'Only pending applications can be rejected.',
      );
    }

    const updated = await this.prisma.sellerApplication.update({
      where: { id: application.id },
      data: {
        status: SellerApplicationStatus.REJECTED,
        rejectionReason: dto.rejectionReason.trim(),
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
    });

    await this.sendOnboardingEmailSafely(
      buildSellerApplicationRejectedTemplate({
        applicantName: updated.applicantFullName,
        storeName: updated.storeName,
        rejectionReason: updated.rejectionReason ?? dto.rejectionReason.trim(),
        reapplyUrl: `${this.getFrontendOrigin()}/sell`,
      }),
      updated.contactEmail,
      updated.applicantFullName,
    );

    return updated;
  }

  async getSellerDashboard(userId: string) {
    const [seller, latestApplication] = await Promise.all([
      this.prisma.seller.findUnique({
        where: { ownerUserId: userId },
      }),
      this.prisma.sellerApplication.findFirst({
        where: { userId },
        orderBy: { submittedAt: 'desc' },
        select: {
          id: true,
          status: true,
          businessCategory: true,
          submittedAt: true,
          reviewedAt: true,
        },
      }),
    ]);

    if (!seller) {
      throw new ForbiddenException(
        'An approved Independent Seller store is required.',
      );
    }

    return {
      seller,
      application: latestApplication,
      upcomingModules: {
        products: false,
        inventory: false,
        orders: false,
        settlements: false,
      },
    };
  }

  private async generateUniqueStoreSlug(storeName: string): Promise<string> {
    const base =
      storeName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 100) || 'trendy-store';

    let candidate = base;
    let suffix = 1;
    while (
      (await this.prisma.seller.findUnique({
        where: { slug: candidate },
        select: { id: true },
      })) ||
      (await this.prisma.sellerApplication.findFirst({
        where: {
          storeSlug: candidate,
          status: SellerApplicationStatus.PENDING,
        },
        select: { id: true },
      }))
    ) {
      suffix += 1;
      candidate = `${base}-${suffix}`;
    }

    return candidate;
  }

  private async ensureUniqueSellerSlugInTx(
    tx: Prisma.TransactionClient,
    preferredSlug: string,
  ): Promise<string> {
    let candidate = preferredSlug;
    let suffix = 1;
    while (
      await tx.seller.findUnique({
        where: { slug: candidate },
        select: { id: true },
      })
    ) {
      suffix += 1;
      candidate = `${preferredSlug}-${suffix}`;
    }
    return candidate;
  }

  private getFrontendOrigin(): string {
    return this.config
      .get<string>('CORS_ORIGIN', 'http://localhost:5173')
      .split(',')[0]
      .trim();
  }

  private async sendOnboardingEmailSafely(
    template: { subject: string; htmlContent: string; textContent: string },
    toEmail: string,
    toName: string,
  ): Promise<void> {
    try {
      await this.emailService.sendTransactionalEmail({
        to: { email: toEmail, name: toName },
        subject: template.subject,
        htmlContent: template.htmlContent,
        textContent: template.textContent,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      this.logger.error(
        `Failed to send seller onboarding email "${template.subject}": ${msg}`,
      );
    }
  }
}
