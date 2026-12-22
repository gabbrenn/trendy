import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { SellerApplicationStatus, UserRole } from '@prisma/client';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface Envelope<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
}

describe('SellerOnboarding & Admin Review (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const uniqueSuffix = Date.now();
  const applicantEmail = `e2e-seller-app-${uniqueSuffix}@example.com`;
  const otherEmail = `e2e-seller-other-${uniqueSuffix}@example.com`;
  const adminEmail = `e2e-seller-admin-${uniqueSuffix}@example.com`;
  const password = 'StrongPass123!';

  let applicantToken = '';
  let otherToken = '';
  let adminToken = '';
  let applicantId = '';
  let otherId = '';
  let adminId = '';
  let applicationId = '';

  const applicationPayload = {
    applicantFullName: 'Alice Uwase',
    businessName: 'Alice Wellness Ltd',
    storeName: `Kigali Glow ${uniqueSuffix}`,
    storeDescription:
      'Curated intimate wellness and self-care products across Kigali.',
    businessCategory: 'Intimate Wellness',
    contactEmail: applicantEmail,
    contactPhone: '+250788123456',
    city: 'Kigali',
    district: 'Gasabo',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();

    prisma = app.get(PrismaService);

    const regApplicant = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: applicantEmail,
        password,
        firstName: 'Alice',
        lastName: 'Uwase',
      })
      .expect(201);
    const appUser = (
      regApplicant.body as Envelope<{
        accessToken: string;
        user: { id: string };
      }>
    ).data;
    applicantToken = appUser.accessToken;
    applicantId = appUser.user.id;

    const regOther = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: otherEmail,
        password,
        firstName: 'Bob',
        lastName: 'Other',
      })
      .expect(201);
    const otherUser = (
      regOther.body as Envelope<{ accessToken: string; user: { id: string } }>
    ).data;
    otherToken = otherUser.accessToken;
    otherId = otherUser.user.id;

    const regAdmin = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: adminEmail,
        password,
        firstName: 'Platform',
        lastName: 'Admin',
      })
      .expect(201);
    const adminUser = (
      regAdmin.body as Envelope<{ accessToken: string; user: { id: string } }>
    ).data;
    adminId = adminUser.user.id;
    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.PLATFORM_ADMIN },
    });
    const adminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: adminEmail, password })
      .expect(200);
    adminToken = (adminLogin.body as Envelope<{ accessToken: string }>).data
      .accessToken;
  });

  afterAll(async () => {
    const userIds = [applicantId, otherId, adminId].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.sellerApplication.deleteMany({
        where: { userId: { in: userIds } },
      });
      await prisma.seller.deleteMany({
        where: { ownerUserId: { in: userIds } },
      });
      await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await app.close();
  });

  it('prevents unapproved customers from accessing seller dashboard', async () => {
    await request(app.getHttpServer())
      .get('/api/seller/dashboard')
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(403);
  });

  it('submits application, prevents duplicate, and blocks non-admin review', async () => {
    const applyRes = await request(app.getHttpServer())
      .post('/api/seller-onboarding/apply')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send(applicationPayload)
      .expect(201);

    const created = (
      applyRes.body as Envelope<{ id: string; status: SellerApplicationStatus }>
    ).data;
    applicationId = created.id;
    expect(created.status).toBe(SellerApplicationStatus.PENDING);

    await request(app.getHttpServer())
      .post('/api/seller-onboarding/apply')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send(applicationPayload)
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/admin/seller-applications/${applicationId}/approve`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/admin/seller-applications')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(403);
  });

  it('allows admin to reject with reason, applicant to resubmit, and admin to approve', async () => {
    const rejectRes = await request(app.getHttpServer())
      .post(`/api/admin/seller-applications/${applicationId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        rejectionReason: 'Please include your district verification note.',
      })
      .expect(200);

    expect(
      (rejectRes.body as Envelope<{ status: SellerApplicationStatus }>).data
        .status,
    ).toBe(SellerApplicationStatus.REJECTED);

    // Other customer cannot resubmit applicant's application
    await request(app.getHttpServer())
      .patch(`/api/seller-onboarding/${applicationId}/resubmit`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send(applicationPayload)
      .expect(404);

    // Applicant resubmits
    const resubmitRes = await request(app.getHttpServer())
      .patch(`/api/seller-onboarding/${applicationId}/resubmit`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ ...applicationPayload, notes: 'Updated district details.' })
      .expect(200);

    expect(
      (resubmitRes.body as Envelope<{ status: SellerApplicationStatus }>).data
        .status,
    ).toBe(SellerApplicationStatus.PENDING);

    // Admin approves
    const approveRes = await request(app.getHttpServer())
      .post(`/api/admin/seller-applications/${applicationId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(
      (approveRes.body as Envelope<{ status: SellerApplicationStatus }>).data
        .status,
    ).toBe(SellerApplicationStatus.APPROVED);

    // Applicant logs in again to obtain INDEPENDENT_SELLER token and accesses both seller & customer endpoints
    const sellerLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: applicantEmail, password })
      .expect(200);
    const sellerToken = (
      sellerLogin.body as Envelope<{
        accessToken: string;
        user: { role: UserRole };
      }>
    ).data;
    expect(sellerToken.user.role).toBe(UserRole.INDEPENDENT_SELLER);

    const dashRes = await request(app.getHttpServer())
      .get('/api/seller/dashboard')
      .set('Authorization', `Bearer ${sellerToken.accessToken}`)
      .expect(200);
    expect(
      (dashRes.body as Envelope<{ seller: { storeName: string } }>).data.seller
        .storeName,
    ).toBe(applicationPayload.storeName);

    // Independent seller retains customer account access
    await request(app.getHttpServer())
      .get('/api/account/profile')
      .set('Authorization', `Bearer ${sellerToken.accessToken}`)
      .expect(200);
  });
});
