import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  SellerStatus,
  SellerType,
  UserRole,
} from '@prisma/client';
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

describe('Shopping Cart & Checkout (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const uniqueSuffix = Date.now();
  const cust1Email = `e2e-shop-cust1-${uniqueSuffix}@example.com`;
  const cust2Email = `e2e-shop-cust2-${uniqueSuffix}@example.com`;
  const seller1Email = `e2e-shop-sel1-${uniqueSuffix}@example.com`;
  const seller2Email = `e2e-shop-sel2-${uniqueSuffix}@example.com`;
  const adminEmail = `e2e-shop-admin-${uniqueSuffix}@example.com`;
  const password = 'StrongPass123!';

  let cust1Token = '';
  let cust2Token = '';
  let cust1Id = '';
  let cust2Id = '';
  let seller1UserId = '';
  let seller2UserId = '';
  let adminId = '';

  let seller1Id = '';
  let seller2Id = '';
  let platformSellerId = '';
  let categoryId = '';

  let prodSeller1Id = '';
  let variantSeller1Id = '';
  let prodSeller2Id = '';
  let prodPlatformId = '';
  let prodDraftId = '';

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

    const registerUser = async (email: string, firstName: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email, password, firstName, lastName: 'Shopper' })
        .expect(201);
      return (
        res.body as Envelope<{ accessToken: string; user: { id: string } }>
      ).data;
    };

    const c1 = await registerUser(cust1Email, 'CustOne');
    cust1Token = c1.accessToken;
    cust1Id = c1.user.id;

    const c2 = await registerUser(cust2Email, 'CustTwo');
    cust2Token = c2.accessToken;
    cust2Id = c2.user.id;

    seller1UserId = (await registerUser(seller1Email, 'SellerOne')).user.id;
    seller2UserId = (await registerUser(seller2Email, 'SellerTwo')).user.id;
    adminId = (await registerUser(adminEmail, 'Admin')).user.id;

    await prisma.user.updateMany({
      where: { id: { in: [seller1UserId, seller2UserId] } },
      data: { role: UserRole.INDEPENDENT_SELLER },
    });
    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.PLATFORM_ADMIN },
    });

    seller1Id = (
      await prisma.seller.create({
        data: {
          ownerUserId: seller1UserId,
          type: SellerType.INDEPENDENT,
          status: SellerStatus.ACTIVE,
          storeName: `Shop Store One ${uniqueSuffix}`,
          slug: `shop-store-one-${uniqueSuffix}`,
        },
      })
    ).id;

    seller2Id = (
      await prisma.seller.create({
        data: {
          ownerUserId: seller2UserId,
          type: SellerType.INDEPENDENT,
          status: SellerStatus.ACTIVE,
          storeName: `Shop Store Two ${uniqueSuffix}`,
          slug: `shop-store-two-${uniqueSuffix}`,
        },
      })
    ).id;

    const existingPlatform = await prisma.seller.findFirst({
      where: { type: SellerType.PLATFORM },
    });
    platformSellerId =
      existingPlatform?.id ??
      (
        await prisma.seller.create({
          data: {
            ownerUserId: adminId,
            type: SellerType.PLATFORM,
            status: SellerStatus.ACTIVE,
            storeName: 'TRENDY Official',
            slug: `trendy-official-shop-${uniqueSuffix}`,
          },
        })
      ).id;

    categoryId = (
      await prisma.category.create({
        data: {
          name: `Shop Cat ${uniqueSuffix}`,
          slug: `shop-cat-${uniqueSuffix}`,
          isActive: true,
        },
      })
    ).id;

    const p1 = await prisma.product.create({
      data: {
        sellerId: seller1Id,
        categoryId,
        name: `Variant Product ${uniqueSuffix}`,
        slug: `variant-prod-${uniqueSuffix}`,
        description: 'Variant item',
        basePriceRwf: 20000,
        hasVariants: true,
        status: ProductStatus.PUBLISHED,
        publishedAt: new Date(),
        variants: {
          create: {
            sellerId: seller1Id,
            sku: `SKU-VAR-${uniqueSuffix}`,
            title: 'Large / Black',
            priceRwf: 24000,
            isActive: true,
            isAvailable: true,
          },
        },
      },
      include: { variants: true },
    });
    prodSeller1Id = p1.id;
    variantSeller1Id = p1.variants[0].id;

    prodSeller2Id = (
      await prisma.product.create({
        data: {
          sellerId: seller2Id,
          categoryId,
          name: `Seller Two Item ${uniqueSuffix}`,
          slug: `seller-two-item-${uniqueSuffix}`,
          description: 'Seller 2 item',
          basePriceRwf: 15000,
          status: ProductStatus.PUBLISHED,
          publishedAt: new Date(),
        },
      })
    ).id;

    prodPlatformId = (
      await prisma.product.create({
        data: {
          sellerId: platformSellerId,
          categoryId,
          name: `TRENDY Official Item ${uniqueSuffix}`,
          slug: `trendy-item-${uniqueSuffix}`,
          description: 'Platform item',
          basePriceRwf: 18000,
          status: ProductStatus.PUBLISHED,
          publishedAt: new Date(),
        },
      })
    ).id;

    prodDraftId = (
      await prisma.product.create({
        data: {
          sellerId: seller1Id,
          categoryId,
          name: `Draft Item ${uniqueSuffix}`,
          slug: `draft-item-${uniqueSuffix}`,
          description: 'Unpublished item',
          basePriceRwf: 10000,
          status: ProductStatus.DRAFT,
        },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.order.deleteMany({
      where: {
        userId: { in: [cust1Id, cust2Id] },
      },
    });
    await prisma.order.deleteMany({
      where: { guestEmail: `guest-checkout-${uniqueSuffix}@example.com` },
    });
    await prisma.cart.deleteMany({
      where: { userId: { in: [cust1Id, cust2Id] } },
    });
    await prisma.product.deleteMany({
      where: {
        id: { in: [prodSeller1Id, prodSeller2Id, prodPlatformId, prodDraftId] },
      },
    });
    await prisma.category.deleteMany({ where: { id: categoryId } });
    await prisma.seller.deleteMany({
      where: { id: { in: [seller1Id, seller2Id] } },
    });
    await prisma.session.deleteMany({
      where: {
        userId: {
          in: [cust1Id, cust2Id, seller1UserId, seller2UserId, adminId],
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          in: [cust1Id, cust2Id, seller1UserId, seller2UserId, adminId],
        },
      },
    });
    await app.close();
  });

  it('validates guest cart, rejects unavailable products, and creates guest pending-payment order', async () => {
    const valRes = await request(app.getHttpServer())
      .post('/api/cart/validate')
      .send({
        items: [
          {
            productId: prodSeller1Id,
            variantId: variantSeller1Id,
            quantity: 2,
          },
          { productId: prodDraftId, quantity: 1 },
        ],
      })
      .expect(200);

    const view = (
      valRes.body as Envelope<{
        subtotalRwf: number;
        hasUnavailableItems: boolean;
      }>
    ).data;
    expect(view.hasUnavailableItems).toBe(true);
    expect(view.subtotalRwf).toBe(48000);

    const guestOrderRes = await request(app.getHttpServer())
      .post('/api/checkout/orders/guest')
      .send({
        idempotencyKey: `guest-idem-${uniqueSuffix}`,
        guestName: 'Guest Shopper',
        guestEmail: `guest-checkout-${uniqueSuffix}@example.com`,
        guestPhone: '+250788000111',
        deliveryAddress: {
          recipientName: 'Guest Shopper',
          phone: '+250788000111',
          province: 'Kigali City',
          district: 'Nyarugenge',
          streetAddress: 'KN 4 Ave',
        },
        items: [
          {
            productId: prodSeller1Id,
            variantId: variantSeller1Id,
            quantity: 1,
          },
          { productId: prodPlatformId, quantity: 2 },
        ],
      })
      .expect(201);

    const guestOrder = (
      guestOrderRes.body as Envelope<{
        order: {
          status: OrderStatus;
          paymentStatus: PaymentStatus;
          subtotalRwf: number;
          sellerOrders: Array<{ sellerType: SellerType }>;
        };
      }>
    ).data.order;

    expect(guestOrder.status).toBe(OrderStatus.PENDING_PAYMENT);
    expect(guestOrder.paymentStatus).toBe(PaymentStatus.UNPAID);
    expect(guestOrder.subtotalRwf).toBe(60000);
    expect(guestOrder.sellerOrders).toHaveLength(2);
  });

  it('merges guest cart, supports multi-seller checkout, prevents duplicate orders & unauthorized access', async () => {
    // Reject adding draft product
    await request(app.getHttpServer())
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ productId: prodDraftId, quantity: 1 })
      .expect(400);

    // Merge guest cart with items from Seller 1, Seller 2, and TRENDY Official
    const mergeRes = await request(app.getHttpServer())
      .post('/api/cart/merge')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        items: [
          {
            productId: prodSeller1Id,
            variantId: variantSeller1Id,
            quantity: 1,
          },
          { productId: prodSeller2Id, quantity: 2 },
          { productId: prodPlatformId, quantity: 1 },
        ],
      })
      .expect(200);

    expect(
      (mergeRes.body as Envelope<{ cart: { subtotalRwf: number } }>).data.cart
        .subtotalRwf,
    ).toBe(72000);

    // Save address
    const addrRes = await request(app.getHttpServer())
      .post('/api/account/addresses')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({
        label: 'Home',
        recipientName: 'Customer One',
        phone: '+250788222333',
        province: 'Kigali City',
        district: 'Gasabo',
        streetAddress: 'KG 15 Rd',
        isDefault: true,
      })
      .expect(201);
    const addressId = (addrRes.body as Envelope<{ id: string }>).data.id;

    // Place order with idempotency key
    const idemKey = `cust-idem-${uniqueSuffix}`;
    const orderRes1 = await request(app.getHttpServer())
      .post('/api/checkout/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ idempotencyKey: idemKey, addressId })
      .expect(201);

    const created = (
      orderRes1.body as Envelope<{
        deduplicated: boolean;
        order: {
          id: string;
          status: OrderStatus;
          subtotalRwf: number;
          sellerOrders: Array<{ sellerType: SellerType }>;
        };
      }>
    ).data;
    expect(created.deduplicated).toBe(false);
    expect(created.order.status).toBe(OrderStatus.PENDING_PAYMENT);
    expect(created.order.subtotalRwf).toBe(72000);
    expect(created.order.sellerOrders).toHaveLength(3);

    // Duplicate submission returns same order
    const orderRes2 = await request(app.getHttpServer())
      .post('/api/checkout/orders')
      .set('Authorization', `Bearer ${cust1Token}`)
      .send({ idempotencyKey: idemKey, addressId })
      .expect(201);
    expect(
      (
        orderRes2.body as Envelope<{
          deduplicated: boolean;
          order: { id: string };
        }>
      ).data.deduplicated,
    ).toBe(true);

    // Cart is cleared after successful order
    const cartAfter = await request(app.getHttpServer())
      .get('/api/cart')
      .set('Authorization', `Bearer ${cust1Token}`)
      .expect(200);
    expect(
      (cartAfter.body as Envelope<{ items: unknown[] }>).data.items,
    ).toHaveLength(0);

    // Another customer cannot view cust1's order
    await request(app.getHttpServer())
      .get(`/api/orders/${created.order.id}`)
      .set('Authorization', `Bearer ${cust2Token}`)
      .expect(404);
  });
});
