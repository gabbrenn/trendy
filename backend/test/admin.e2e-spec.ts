import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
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

describe('AdminModule (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const uniqueSuffix = Date.now();
  const customerEmail = `e2e-admin-cust-${uniqueSuffix}@example.com`;
  const sellerEmail = `e2e-admin-seller-${uniqueSuffix}@example.com`;
  const adminEmail = `e2e-admin-user-${uniqueSuffix}@example.com`;
  const password = 'StrongPass123!';

  let customerToken = '';
  let sellerToken = '';
  let adminToken = '';
  let customerId = '';
  let sellerId = '';
  let adminId = '';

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

    const custReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: customerEmail,
        password,
        firstName: 'Cust',
        lastName: 'User',
      })
      .expect(201);
    const custData = (
      custReg.body as Envelope<{ accessToken: string; user: { id: string } }>
    ).data;
    customerToken = custData.accessToken;
    customerId = custData.user.id;

    const sellerReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: sellerEmail,
        password,
        firstName: 'Sell',
        lastName: 'User',
      })
      .expect(201);
    const sellerData = (
      sellerReg.body as Envelope<{ accessToken: string; user: { id: string } }>
    ).data;
    sellerId = sellerData.user.id;
    await prisma.user.update({
      where: { id: sellerId },
      data: { role: UserRole.INDEPENDENT_SELLER },
    });
    const sellerLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: sellerEmail, password })
      .expect(200);
    sellerToken = (sellerLogin.body as Envelope<{ accessToken: string }>).data
      .accessToken;

    const adminReg = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: adminEmail,
        password,
        firstName: 'Admin',
        lastName: 'User',
      })
      .expect(201);
    const adminData = (
      adminReg.body as Envelope<{ accessToken: string; user: { id: string } }>
    ).data;
    adminId = adminData.user.id;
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
    const userIds = [customerId, sellerId, adminId].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await app.close();
  });

  it('blocks unauthenticated and non-admin access to admin endpoints', async () => {
    await request(app.getHttpServer()).get('/api/admin/dashboard').expect(401);

    await request(app.getHttpServer())
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/admin/customers')
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(403);
  });

  it('allows PLATFORM_ADMIN to view dashboard, customers, sellers, and user details', async () => {
    const dashRes = await request(app.getHttpServer())
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const dashData = (
      dashRes.body as Envelope<{ users: { total: number; customers: number } }>
    ).data;
    expect(dashData.users.total).toBeGreaterThanOrEqual(3);
    expect(dashData.users.customers).toBeGreaterThanOrEqual(1);

    const custRes = await request(app.getHttpServer())
      .get('/api/admin/customers')
      .query({ search: customerEmail })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const custList = (
      custRes.body as Envelope<{ items: Array<{ id: string; email: string }> }>
    ).data;
    expect(custList.items).toHaveLength(1);
    expect(custList.items[0].id).toBe(customerId);

    const sellerRes = await request(app.getHttpServer())
      .get('/api/admin/sellers')
      .query({ search: sellerEmail })
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const sellerList = (
      sellerRes.body as Envelope<{ items: Array<{ id: string }> }>
    ).data;
    expect(sellerList.items).toHaveLength(1);
    expect(sellerList.items[0].id).toBe(sellerId);

    const detailRes = await request(app.getHttpServer())
      .get(`/api/admin/users/${customerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const detail = (
      detailRes.body as Envelope<{ id: string; passwordHash?: string }>
    ).data;
    expect(detail.id).toBe(customerId);
    expect(detail.passwordHash).toBeUndefined();
  });

  it('allows unverified customers to log in and resend email verification when enforcement is disabled', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifier: customerEmail, password })
      .expect(200);

    const token = (loginRes.body as Envelope<{ accessToken: string }>).data
      .accessToken;

    await request(app.getHttpServer())
      .post('/api/auth/verify-email/request')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(200);
  });
});
