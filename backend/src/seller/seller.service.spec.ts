import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  SellerApplicationStatus,
  SellerStatus,
  SellerType,
  UserRole,
} from '@prisma/client';
import type { EmailService } from '../mail/mail.service';
import type { PrismaService } from '../prisma/prisma.service';
import { SellerService } from './seller.service';

describe('SellerService', () => {
  let service: SellerService;
  let prisma: {
    user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    seller: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    sellerApplication: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let emailService: {
    sendTransactionalEmail: jest.Mock;
  };

  const validDto = {
    applicantFullName: 'Alice Uwase',
    businessName: 'Alice Wellness Ltd',
    storeName: 'Kigali Glow',
    storeDescription:
      'Curated intimate wellness and self-care essentials in Kigali.',
    businessCategory: 'Intimate Wellness',
    contactEmail: 'alice@example.com',
    contactPhone: '+250788123456',
    city: 'Kigali',
    district: 'Gasabo',
  };

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      seller: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      sellerApplication: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: typeof prisma) => unknown)(prisma);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    emailService = {
      sendTransactionalEmail: jest.fn().mockResolvedValue({ sent: true }),
    };

    const config = new ConfigService({
      CORS_ORIGIN: 'http://localhost:5173',
    });

    service = new SellerService(
      prisma as unknown as PrismaService,
      emailService as unknown as EmailService,
      config,
    );
  });

  it('submits a pending application and sends confirmation email', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'cust-1',
      role: UserRole.CUSTOMER,
      deletedAt: null,
    });
    prisma.seller.findUnique.mockResolvedValue(null);
    prisma.sellerApplication.findFirst.mockResolvedValue(null);
    prisma.sellerApplication.create.mockResolvedValue({
      id: 'app-1',
      userId: 'cust-1',
      status: SellerApplicationStatus.PENDING,
      applicantFullName: 'Alice Uwase',
      storeName: 'Kigali Glow',
      storeSlug: 'kigali-glow',
      contactEmail: 'alice@example.com',
    });

    const created = await service.submitApplication('cust-1', validDto);

    expect(created.status).toBe(SellerApplicationStatus.PENDING);
    expect(emailService.sendTransactionalEmail).toHaveBeenCalledTimes(1);
  });

  it('prevents duplicate pending applications', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'cust-1',
      role: UserRole.CUSTOMER,
      deletedAt: null,
    });
    prisma.seller.findUnique.mockResolvedValue(null);
    prisma.sellerApplication.findFirst.mockResolvedValue({
      id: 'app-1',
      status: SellerApplicationStatus.PENDING,
    });

    await expect(service.submitApplication('cust-1', validDto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('does not fail application submission if email dispatch fails', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'cust-1',
      role: UserRole.CUSTOMER,
      deletedAt: null,
    });
    prisma.seller.findUnique.mockResolvedValue(null);
    prisma.sellerApplication.findFirst.mockResolvedValue(null);
    prisma.sellerApplication.create.mockResolvedValue({
      id: 'app-1',
      userId: 'cust-1',
      status: SellerApplicationStatus.PENDING,
      applicantFullName: 'Alice Uwase',
      storeName: 'Kigali Glow',
      storeSlug: 'kigali-glow',
      contactEmail: 'alice@example.com',
    });
    emailService.sendTransactionalEmail.mockRejectedValue(
      new Error('Network down'),
    );

    const created = await service.submitApplication('cust-1', validDto);
    expect(created.id).toBe('app-1');
  });

  it('approves pending application in transaction, creates Seller, and updates role', async () => {
    prisma.sellerApplication.findUnique.mockResolvedValue({
      id: 'app-1',
      userId: 'cust-1',
      status: SellerApplicationStatus.PENDING,
      applicantFullName: 'Alice Uwase',
      businessName: 'Alice Wellness Ltd',
      storeName: 'Kigali Glow',
      storeSlug: 'kigali-glow',
      storeDescription: validDto.storeDescription,
      contactEmail: 'alice@example.com',
      contactPhone: '+250788123456',
      city: 'Kigali',
      district: 'Gasabo',
    });
    prisma.seller.findUnique.mockResolvedValue(null);
    prisma.seller.create.mockResolvedValue({
      id: 'seller-1',
      ownerUserId: 'cust-1',
      type: SellerType.INDEPENDENT,
      status: SellerStatus.ACTIVE,
      storeName: 'Kigali Glow',
      slug: 'kigali-glow',
    });
    prisma.user.update.mockResolvedValue({
      id: 'cust-1',
      role: UserRole.INDEPENDENT_SELLER,
    });
    prisma.sellerApplication.update.mockResolvedValue({
      id: 'app-1',
      status: SellerApplicationStatus.APPROVED,
      applicantFullName: 'Alice Uwase',
      storeName: 'Kigali Glow',
      contactEmail: 'alice@example.com',
      seller: { id: 'seller-1' },
    });

    const approved = await service.approveApplication('admin-1', 'app-1');

    expect(approved.status).toBe(SellerApplicationStatus.APPROVED);
    expect(prisma.seller.create).toHaveBeenCalledTimes(1);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'cust-1' },
      data: { role: UserRole.INDEPENDENT_SELLER },
    });
    expect(emailService.sendTransactionalEmail).toHaveBeenCalledTimes(1);
  });

  it('prevents administrators from approving their own application', async () => {
    prisma.sellerApplication.findUnique.mockResolvedValue({
      id: 'app-1',
      userId: 'admin-1',
      status: SellerApplicationStatus.PENDING,
    });

    await expect(
      service.approveApplication('admin-1', 'app-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects pending application with reason and sends rejection email', async () => {
    prisma.sellerApplication.findUnique.mockResolvedValue({
      id: 'app-1',
      userId: 'cust-1',
      status: SellerApplicationStatus.PENDING,
      applicantFullName: 'Alice Uwase',
      storeName: 'Kigali Glow',
      contactEmail: 'alice@example.com',
    });
    prisma.sellerApplication.update.mockResolvedValue({
      id: 'app-1',
      status: SellerApplicationStatus.REJECTED,
      applicantFullName: 'Alice Uwase',
      storeName: 'Kigali Glow',
      contactEmail: 'alice@example.com',
      rejectionReason: 'Incomplete business description.',
    });

    const rejected = await service.rejectApplication('admin-1', 'app-1', {
      rejectionReason: 'Incomplete business description.',
    });

    expect(rejected.status).toBe(SellerApplicationStatus.REJECTED);
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(emailService.sendTransactionalEmail).toHaveBeenCalledTimes(1);
  });

  it('allows resubmission only when application is REJECTED', async () => {
    prisma.sellerApplication.findFirst.mockResolvedValue({
      id: 'app-1',
      userId: 'cust-1',
      status: SellerApplicationStatus.PENDING,
    });

    await expect(
      service.resubmitApplication('cust-1', 'app-1', validDto),
    ).rejects.toThrow(BadRequestException);
  });
});
