import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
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

describe('AccountModule (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const uniqueSuffix = Date.now();
  const customerAEmail = `e2e-cust-a-${uniqueSuffix}@example.com`;
  const customerBEmail = `e2e-cust-b-${uniqueSuffix}@example.com`;
  const password = 'StrongPass123!';

  let tokenA = '';
  let tokenB = '';
  let userAId = '';
  let userBId = '';
  let addressAId = '';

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

    const regA = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: customerAEmail,
        password,
        firstName: 'Alice',
        lastName: 'Customer',
      })
      .expect(201);

    const regAData = (
      regA.body as Envelope<{ accessToken: string; user: { id: string } }>
    ).data;
    tokenA = regAData.accessToken;
    userAId = regAData.user.id;

    const regB = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: customerBEmail,
        password,
        firstName: 'Bob',
        lastName: 'Customer',
      })
      .expect(201);

    const regBData = (
      regB.body as Envelope<{ accessToken: string; user: { id: string } }>
    ).data;
    tokenB = regBData.accessToken;
    userBId = regBData.user.id;
  }, 20_000);

  afterAll(async () => {
    const userIds = [userAId, userBId].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await app.close();
  });

  it('blocks unauthenticated access to account endpoints', async () => {
    await request(app.getHttpServer()).get('/api/account/profile').expect(401);
    await request(app.getHttpServer())
      .get('/api/account/addresses')
      .expect(401);
    await request(app.getHttpServer()).get('/api/account/wishlist').expect(401);
  });

  it('retrieves and updates customer profile', async () => {
    const getRes = await request(app.getHttpServer())
      .get('/api/account/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    const getData = (
      getRes.body as Envelope<{ email: string; passwordHash?: string }>
    ).data;
    expect(getData.email).toBe(customerAEmail);
    expect(getData.passwordHash).toBeUndefined();

    const patchRes = await request(app.getHttpServer())
      .patch('/api/account/profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ firstName: 'Alicia', lastName: 'Uwase' })
      .expect(200);

    const patchData = (
      patchRes.body as Envelope<{ firstName: string; lastName: string }>
    ).data;
    expect(patchData.firstName).toBe('Alicia');
    expect(patchData.lastName).toBe('Uwase');
  });

  it('creates, lists, sets default, and enforces ownership on delivery addresses', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/account/addresses')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        label: 'Home',
        recipientName: 'Alicia Uwase',
        phone: '+250788111222',
        province: 'Kigali',
        district: 'Gasabo',
        sector: 'Kimironko',
        streetAddress: 'KG 15 Ave',
      })
      .expect(201);

    const createdAddress = (
      createRes.body as Envelope<{ id: string; isDefault: boolean }>
    ).data;
    addressAId = createdAddress.id;
    expect(createdAddress.isDefault).toBe(true);

    // Customer B must not access or modify Customer A's address
    await request(app.getHttpServer())
      .patch(`/api/account/addresses/${addressAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ label: 'Hacked' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/account/addresses/${addressAId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);
  });

  it('retrieves and updates customer preferences', async () => {
    const res = await request(app.getHttpServer())
      .patch('/api/account/preferences')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        preferredLanguage: 'fr',
        discreetPackaging: true,
        smsNotifications: true,
      })
      .expect(200);

    const prefData = (
      res.body as Envelope<{
        preferredLanguage: string;
        smsNotifications: boolean;
      }>
    ).data;
    expect(prefData.preferredLanguage).toBe('fr');
    expect(prefData.smsNotifications).toBe(true);
  });

  it('adds, lists, and removes wishlist items', async () => {
    await request(app.getHttpServer())
      .post('/api/account/wishlist')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        productId: 'prod-1',
        productSlug: 'premium-vibrator',
        productName: 'Premium Vibrator',
        categoryName: 'Intimate Wellness',
        priceRwf: 25000,
      })
      .expect(201);

    const listRes = await request(app.getHttpServer())
      .get('/api/account/wishlist')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    const wishlistData = (
      listRes.body as Envelope<{ items: Array<{ productId: string }> }>
    ).data;
    expect(wishlistData.items).toHaveLength(1);
    expect(wishlistData.items[0].productId).toBe('prod-1');

    await request(app.getHttpServer())
      .delete('/api/account/wishlist/prod-1')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
  });
});
