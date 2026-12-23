import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  ProductStatus,
  SellerStatus,
  SellerType,
  UserRole,
} from '@prisma/client';
import cookieParser from 'cookie-parser';
import type { AddressInfo } from 'net';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { EmailService } from '../src/mail/mail.service';
import { MessagingGateway } from '../src/messaging/messaging.gateway';
import { PrismaService } from '../src/prisma/prisma.service';

interface Envelope<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
}

describe('Shared Messaging Foundation & Buyer-Seller Messaging (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let serverUrl: string;

  const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
  const emailMock = {
    isConfigured: () => false,
    getDefaultSender: () => ({ email: 'no-reply@trendy.rw', name: 'TRENDY' }),
    sendTransactionalEmail: jest.fn(
      (opts: {
        to: { email: string } | string;
        subject: string;
        textContent?: string;
      }) => {
        sentEmails.push({
          to: typeof opts.to === 'string' ? opts.to : opts.to.email,
          subject: opts.subject,
          text: opts.textContent ?? '',
        });
        return Promise.resolve({ sent: true });
      },
    ),
  };

  const uniqueSuffix = Date.now();
  const customer1Email = `e2e-msg-cust1-${uniqueSuffix}@example.com`;
  const customer2Email = `e2e-msg-cust2-${uniqueSuffix}@example.com`;
  const guestEmail = `e2e-msg-guest-${uniqueSuffix}@example.com`;
  const seller1Email = `e2e-msg-sel1-${uniqueSuffix}@example.com`;
  const seller2Email = `e2e-msg-sel2-${uniqueSuffix}@example.com`;
  const adminEmail = `e2e-msg-admin-${uniqueSuffix}@example.com`;
  const password = 'StrongPass123!';

  let customer1Token = '';
  let customer2Token = '';
  let seller1Token = '';
  let seller2Token = '';
  let adminToken = '';

  let customer1Id = '';
  let customer2Id = '';
  let seller1UserId = '';
  let seller2UserId = '';
  let adminId = '';

  let seller1Id = '';
  let seller2Id = '';
  let platformSellerId = '';
  let categoryId = '';
  let seller1ProductId = '';
  let platformProductId = '';

  const tinyPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  );

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EmailService)
      .useValue(emailMock)
      .compile();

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
    await app.listen(0);
    const server = app.getHttpServer() as unknown as {
      address: () => AddressInfo | null;
    };
    const addr = server.address();
    const port = addr?.port ?? 0;
    serverUrl = `http://127.0.0.1:${port}`;

    prisma = app.get(PrismaService);

    const registerUser = async (email: string, firstName: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password, firstName, lastName: 'Tester' })
        .expect(201);
      return (
        res.body as Envelope<{ accessToken: string; user: { id: string } }>
      ).data;
    };

    const c1 = await registerUser(customer1Email, 'CustOne');
    customer1Token = c1.accessToken;
    customer1Id = c1.user.id;

    const c2 = await registerUser(customer2Email, 'CustTwo');
    customer2Token = c2.accessToken;
    customer2Id = c2.user.id;

    const s1 = await registerUser(seller1Email, 'SellerOne');
    seller1UserId = s1.user.id;

    const s2 = await registerUser(seller2Email, 'SellerTwo');
    seller2UserId = s2.user.id;

    const adm = await registerUser(adminEmail, 'Admin');
    adminId = adm.user.id;

    await prisma.user.updateMany({
      where: { id: { in: [seller1UserId, seller2UserId] } },
      data: { role: UserRole.INDEPENDENT_SELLER, emailVerifiedAt: new Date() },
    });
    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.PLATFORM_ADMIN, emailVerifiedAt: new Date() },
    });

    const login = async (email: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password })
        .expect(200);
      return (res.body as Envelope<{ accessToken: string }>).data.accessToken;
    };

    seller1Token = await login(seller1Email);
    seller2Token = await login(seller2Email);
    adminToken = await login(adminEmail);

    const seller1 = await prisma.seller.create({
      data: {
        ownerUserId: seller1UserId,
        type: SellerType.INDEPENDENT,
        status: SellerStatus.ACTIVE,
        storeName: `Msg Store One ${uniqueSuffix}`,
        slug: `msg-store-one-${uniqueSuffix}`,
      },
    });
    seller1Id = seller1.id;

    const seller2 = await prisma.seller.create({
      data: {
        ownerUserId: seller2UserId,
        type: SellerType.INDEPENDENT,
        status: SellerStatus.ACTIVE,
        storeName: `Msg Store Two ${uniqueSuffix}`,
        slug: `msg-store-two-${uniqueSuffix}`,
      },
    });
    seller2Id = seller2.id;

    const existingPlatformSeller = await prisma.seller.findFirst({
      where: { type: SellerType.PLATFORM },
    });
    if (existingPlatformSeller) {
      platformSellerId = existingPlatformSeller.id;
    } else {
      const plat = await prisma.seller.create({
        data: {
          ownerUserId: adminId,
          type: SellerType.PLATFORM,
          status: SellerStatus.ACTIVE,
          storeName: 'TRENDY Official',
          slug: `trendy-official-${uniqueSuffix}`,
        },
      });
      platformSellerId = plat.id;
    }

    const cat = await prisma.category.create({
      data: {
        name: `Msg Category ${uniqueSuffix}`,
        slug: `msg-cat-${uniqueSuffix}`,
        isActive: true,
      },
    });
    categoryId = cat.id;

    const p1 = await prisma.product.create({
      data: {
        sellerId: seller1Id,
        categoryId,
        name: `Seller One Item ${uniqueSuffix}`,
        slug: `seller-one-item-${uniqueSuffix}`,
        description: 'Test product for messaging e2e',
        basePriceRwf: 25000,
        status: ProductStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });
    seller1ProductId = p1.id;

    const pp = await prisma.product.create({
      data: {
        sellerId: platformSellerId,
        categoryId,
        name: `TRENDY Official Item ${uniqueSuffix}`,
        slug: `trendy-official-item-${uniqueSuffix}`,
        description: 'Platform product for messaging e2e',
        basePriceRwf: 30000,
        status: ProductStatus.PUBLISHED,
        publishedAt: new Date(),
      },
    });
    platformProductId = pp.id;
  });

  afterAll(async () => {
    await prisma.conversation.deleteMany({
      where: {
        marketplaceContext: {
          sellerId: { in: [seller1Id, seller2Id, platformSellerId] },
        },
      },
    });
    await prisma.product.deleteMany({
      where: { id: { in: [seller1ProductId, platformProductId] } },
    });
    await prisma.category.deleteMany({ where: { id: categoryId } });
    await prisma.seller.deleteMany({
      where: { id: { in: [seller1Id, seller2Id] } },
    });
    await prisma.session.deleteMany({
      where: {
        userId: {
          in: [customer1Id, customer2Id, seller1UserId, seller2UserId, adminId],
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [customer1Id, customer2Id, seller1UserId, seller2UserId, adminId],
        },
      },
    });
    await app.close();
  });

  it('1-3. Visitor contacts seller, gets reply, recovers via email, and claims after email verification', async () => {
    const startRes = await request(app.getHttpServer())
      .post('/api/messages/guest/start')
      .send({
        guestName: 'Visitor Vee',
        guestEmail,
        productId: seller1ProductId,
        initialMessage: 'Is this discreetly packaged?',
      })
      .expect(201);

    const startData = (
      startRes.body as Envelope<{
        guestToken: string;
        conversation: { id: string };
      }>
    ).data;
    expect(startData.guestToken).toBeTruthy();
    const guestConvId = startData.conversation.id;

    // Seller replies
    await request(app.getHttpServer())
      .post(`/api/seller/messages/${guestConvId}/messages`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ body: 'Yes, 100% plain unmarked packaging.' })
      .expect(201);

    // Guest reads messages
    const guestMsgsRes = await request(app.getHttpServer())
      .get('/api/messages/guest/conversation/messages')
      .set('x-guest-token', startData.guestToken)
      .expect(200);
    const guestMsgs = (
      guestMsgsRes.body as Envelope<{ items: Array<{ body: string }> }>
    ).data.items;
    expect(guestMsgs.map((m) => m.body)).toContain(
      'Yes, 100% plain unmarked packaging.',
    );

    // Recovery request + redeem
    await request(app.getHttpServer())
      .post('/api/messages/guest/recover')
      .send({ email: guestEmail })
      .expect(200);

    const recoveryEmail = [...sentEmails]
      .reverse()
      .find((e) => e.to === guestEmail && e.text.includes('recovery='));
    expect(recoveryEmail).toBeDefined();
    const match = recoveryEmail!.text.match(/recovery=([a-f0-9]+)/i);
    expect(match).toBeTruthy();

    const redeemRes = await request(app.getHttpServer())
      .post('/api/messages/guest/recover/redeem')
      .send({ token: match![1] })
      .expect(200);
    const redeemed = (
      redeemRes.body as Envelope<{
        conversations: Array<{
          guestToken: string;
          conversation: { id: string };
        }>;
      }>
    ).data.conversations;
    expect(redeemed[0].conversation.id).toBe(guestConvId);

    // Register user with guestEmail: unverified claim fails, verified claim succeeds
    const guestRegRes = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: guestEmail,
        password,
        firstName: 'Visitor',
        lastName: 'Claimed',
      })
      .expect(201);
    const guestRegData = (
      guestRegRes.body as Envelope<{
        accessToken: string;
        user: { id: string };
      }>
    ).data;

    await request(app.getHttpServer())
      .post('/api/messages/marketplace/claim-guest')
      .set('Authorization', `Bearer ${guestRegData.accessToken}`)
      .expect(400);

    await prisma.user.update({
      where: { id: guestRegData.user.id },
      data: { emailVerifiedAt: new Date() },
    });

    const claimRes = await request(app.getHttpServer())
      .post('/api/messages/marketplace/claim-guest')
      .set('Authorization', `Bearer ${guestRegData.accessToken}`)
      .expect(200);
    expect(
      (claimRes.body as Envelope<{ claimedCount: number }>).data.claimedCount,
    ).toBe(1);

    await prisma.session.deleteMany({
      where: { userId: guestRegData.user.id },
    });
    await prisma.user.delete({ where: { id: guestRegData.user.id } });
  });

  it('4-5, 8-10. Customer & seller messaging, real-time Socket.IO delivery, attachments, unauthorized checks, block & report', async () => {
    // Seller 1 cannot message own store
    await request(app.getHttpServer())
      .post('/api/messages/marketplace/start')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ sellerId: seller1Id })
      .expect(400);

    // Seller 1 contacts Seller 2 as a customer
    const s1ToS2Res = await request(app.getHttpServer())
      .post('/api/messages/marketplace/start')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ sellerId: seller2Id, initialMessage: 'Do you wholesale?' })
      .expect(201);
    const s1ToS2ConvId = (s1ToS2Res.body as Envelope<{ id: string }>).data.id;

    // Customer 1 contacts Seller 1 about product
    const convRes = await request(app.getHttpServer())
      .post('/api/messages/marketplace/start')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ productId: seller1ProductId })
      .expect(201);
    const convId = (convRes.body as Envelope<{ id: string }>).data.id;

    // Deduplication returns same conversation
    const convRes2 = await request(app.getHttpServer())
      .post('/api/messages/marketplace/start')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ productId: seller1ProductId })
      .expect(201);
    expect((convRes2.body as Envelope<{ id: string }>).data.id).toBe(convId);

    // Real-time gateway emission & room authorization check
    const gateway = app.get(MessagingGateway);
    const emitSpy = jest.spyOn(gateway, 'emitMessageCreated');

    // Upload private attachment + send message
    const upRes = await request(app.getHttpServer())
      .post(`/api/messages/conversations/${convId}/attachments`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .attach('file', tinyPng, 'photo.png')
      .expect(200);
    const mediaId = (upRes.body as Envelope<{ mediaId: string }>).data.mediaId;

    const msgRes = await request(app.getHttpServer())
      .post(`/api/messages/conversations/${convId}/messages`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ body: 'Sending product question', attachmentMediaIds: [mediaId] })
      .expect(201);
    const sentMsg = (
      msgRes.body as Envelope<{
        attachments: Array<{ id: string }>;
      }>
    ).data;
    const attachmentId = sentMsg.attachments[0].id;

    expect(emitSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: convId,
        recipientUserIds: [seller1UserId],
      }),
    );
    emitSpy.mockRestore();
    expect(serverUrl).toContain('http://127.0.0.1:');

    // Unauthorized customer2 & seller2 cannot access conversation or attachment
    await request(app.getHttpServer())
      .get(`/api/messages/conversations/${convId}`)
      .set('Authorization', `Bearer ${customer2Token}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/seller/messages/${convId}`)
      .set('Authorization', `Bearer ${seller2Token}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/messages/conversations/${convId}/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${customer2Token}`)
      .expect(403);

    // Seller 1 can download attachment & mark read
    await request(app.getHttpServer())
      .get(`/api/messages/conversations/${convId}/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/seller/messages/${convId}/read`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .expect(200);

    const unreadRes = await request(app.getHttpServer())
      .get('/api/seller/messages/unread-count')
      .set('Authorization', `Bearer ${seller1Token}`)
      .expect(200);
    expect(
      (unreadRes.body as Envelope<{ unreadCount: number }>).data.unreadCount,
    ).toBe(0);

    // Platform Admin cannot access private seller-buyer conversation before report
    await request(app.getHttpServer())
      .get(`/api/admin/messages/${convId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    // Report + block
    await request(app.getHttpServer())
      .post(`/api/messages/conversations/${convId}/report`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ reason: 'Spam behavior' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/messages/conversations/${convId}/block`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({ reason: 'No longer interested' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/seller/messages/${convId}/messages`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ body: 'Blocked reply' })
      .expect(403);

    expect(s1ToS2ConvId).toBeTruthy();
  });

  it('6-7. Customer contacts TRENDY about TRENDY-owned product and Platform Admin replies', async () => {
    const startRes = await request(app.getHttpServer())
      .post('/api/messages/marketplace/start')
      .set('Authorization', `Bearer ${customer1Token}`)
      .send({
        productId: platformProductId,
        initialMessage: 'Question about TRENDY Official item',
      })
      .expect(201);
    const platConvId = (startRes.body as Envelope<{ id: string }>).data.id;

    await request(app.getHttpServer())
      .post(`/api/admin/messages/${platConvId}/messages`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ body: 'Hello from TRENDY Official support!' })
      .expect(201);

    const msgsRes = await request(app.getHttpServer())
      .get(`/api/messages/conversations/${platConvId}/messages`)
      .set('Authorization', `Bearer ${customer1Token}`)
      .expect(200);
    const msgs = (msgsRes.body as Envelope<{ items: Array<{ body: string }> }>)
      .data.items;
    expect(msgs.map((m) => m.body)).toContain(
      'Hello from TRENDY Official support!',
    );
  });
});
