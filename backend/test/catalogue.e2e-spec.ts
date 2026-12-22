import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import {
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

describe('Product Catalogue & Marketplace Management (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const uniqueSuffix = Date.now();
  const customerEmail = `e2e-cat-cust-${uniqueSuffix}@example.com`;
  const seller1Email = `e2e-cat-sel1-${uniqueSuffix}@example.com`;
  const seller2Email = `e2e-cat-sel2-${uniqueSuffix}@example.com`;
  const adminEmail = `e2e-cat-admin-${uniqueSuffix}@example.com`;
  const password = 'StrongPass123!';

  let customerToken = '';
  let seller1Token = '';
  let seller2Token = '';
  let adminToken = '';

  let customerId = '';
  let seller1UserId = '';
  let seller2UserId = '';
  let adminId = '';

  let seller1Id = '';
  let seller2Id = '';

  let parentCategoryId = '';
  let childCategoryId = '';
  let sellerProductId = '';
  let sellerProductSlug = '';
  let platformProductId = '';
  let platformProductSlug = '';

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
        .send({ email, password, firstName, lastName: 'Tester' })
        .expect(201);
      return (
        res.body as Envelope<{ accessToken: string; user: { id: string } }>
      ).data;
    };

    const cust = await registerUser(customerEmail, 'Customer');
    customerToken = cust.accessToken;
    customerId = cust.user.id;

    const sel1 = await registerUser(seller1Email, 'SellerOne');
    seller1Token = sel1.accessToken;
    seller1UserId = sel1.user.id;

    const sel2 = await registerUser(seller2Email, 'SellerTwo');
    seller2Token = sel2.accessToken;
    seller2UserId = sel2.user.id;

    const adm = await registerUser(adminEmail, 'Admin');
    adminToken = adm.accessToken;
    adminId = adm.user.id;

    await prisma.user.update({
      where: { id: adminId },
      data: { role: UserRole.PLATFORM_ADMIN },
    });
    await prisma.user.update({
      where: { id: seller1UserId },
      data: { role: UserRole.INDEPENDENT_SELLER },
    });
    await prisma.user.update({
      where: { id: seller2UserId },
      data: { role: UserRole.INDEPENDENT_SELLER },
    });

    const loginUser = async (email: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ identifier: email, password })
        .expect(200);
      return (res.body as Envelope<{ accessToken: string }>).data.accessToken;
    };

    adminToken = await loginUser(adminEmail);
    seller1Token = await loginUser(seller1Email);
    seller2Token = await loginUser(seller2Email);

    const s1 = await prisma.seller.create({
      data: {
        ownerUserId: seller1UserId,
        type: SellerType.INDEPENDENT,
        status: SellerStatus.ACTIVE,
        storeName: `Seller One ${uniqueSuffix}`,
        slug: `seller-one-${uniqueSuffix}`,
        approvedAt: new Date(),
      },
    });
    seller1Id = s1.id;

    const s2 = await prisma.seller.create({
      data: {
        ownerUserId: seller2UserId,
        type: SellerType.INDEPENDENT,
        status: SellerStatus.ACTIVE,
        storeName: `Seller Two ${uniqueSuffix}`,
        slug: `seller-two-${uniqueSuffix}`,
        approvedAt: new Date(),
      },
    });
    seller2Id = s2.id;
  }, 30000);

  afterAll(async () => {
    const sellerIds = [seller1Id, seller2Id].filter(Boolean);
    const userIds = [customerId, seller1UserId, seller2UserId, adminId].filter(Boolean);

    if (sellerIds.length > 0) {
      await prisma.productImage.deleteMany({
        where: { product: { sellerId: { in: sellerIds } } },
      });
      await prisma.productVariant.deleteMany({
        where: { sellerId: { in: sellerIds } },
      });
      await prisma.product.deleteMany({
        where: {
          OR: [
            ...(platformProductId ? [{ id: platformProductId }] : []),
            { sellerId: { in: sellerIds } },
          ],
        },
      });
    } else if (platformProductId) {
      await prisma.product.deleteMany({ where: { id: platformProductId } });
    }

    if (childCategoryId) {
      await prisma.category.deleteMany({ where: { id: childCategoryId } });
    }
    if (parentCategoryId) {
      await prisma.category.deleteMany({ where: { id: parentCategoryId } });
    }
    if (sellerIds.length > 0) {
      await prisma.seller.deleteMany({ where: { id: { in: sellerIds } } });
    }
    if (userIds.length > 0) {
      await prisma.product.deleteMany({
        where: { seller: { ownerUserId: { in: userIds } } },
      });
      await prisma.seller.deleteMany({
        where: { ownerUserId: { in: userIds } },
      });
      await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    if (app) {
      await app.close();
    }
  }, 30000);

  it('allows Platform Admin to create parent and child categories and denies customers/sellers', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/catalogue/categories')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Unauthorized Cat' })
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/admin/catalogue/categories')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ name: 'Unauthorized Cat' })
      .expect(403);

    const parentRes = await request(app.getHttpServer())
      .post('/api/admin/catalogue/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `E2E Wellness ${uniqueSuffix}`,
        description: 'E2E parent category',
      })
      .expect(201);
    parentCategoryId = (parentRes.body as Envelope<{ id: string }>).data.id;

    const childRes = await request(app.getHttpServer())
      .post('/api/admin/catalogue/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `E2E Oils ${uniqueSuffix}`,
        parentId: parentCategoryId,
      })
      .expect(201);
    childCategoryId = (childRes.body as Envelope<{ id: string }>).data.id;
  });

  it('enforces seller authorization and prevents customers from creating products', async () => {
    await request(app.getHttpServer())
      .post('/api/seller/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        categoryId: childCategoryId,
        name: 'Blocked Customer Product',
        description: 'Should not be allowed for regular customers.',
        basePriceRwf: 15000,
      })
      .expect(403);
  });

  it('allows seller to create draft, manage variants with unique SKUs, and prevents status bypass', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/seller/products')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        categoryId: childCategoryId,
        name: `Silk Massage Oil ${uniqueSuffix}`,
        shortDescription: 'Warming botanical massage oil',
        description:
          'Dermatologist-tested warming massage oil in discreet packaging.',
        brand: 'Kigali Botanicals',
        basePriceRwf: 24000,
        compareAtPriceRwf: 30000,
        hasVariants: true,
        variants: [
          {
            sku: `OIL-50-${uniqueSuffix}`,
            title: '50ml Bottle',
            size: '50ml',
            priceRwf: 24000,
          },
          {
            sku: `OIL-100-${uniqueSuffix}`,
            title: '100ml Bottle',
            size: '100ml',
            priceRwf: 38000,
          },
        ],
      })
      .expect(201);

    const created = (
      createRes.body as Envelope<{
        id: string;
        slug: string;
        status: ProductStatus;
        variants: Array<{ id: string; sku: string }>;
      }>
    ).data;
    sellerProductId = created.id;
    sellerProductSlug = created.slug;
    expect(created.status).toBe(ProductStatus.DRAFT);
    expect(created.variants).toHaveLength(2);

    // Reject duplicate SKU within payload
    await request(app.getHttpServer())
      .post('/api/seller/products')
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        categoryId: childCategoryId,
        name: `Duplicate SKU Test ${uniqueSuffix}`,
        description: 'Testing duplicate SKU validation in variants.',
        basePriceRwf: 12000,
        hasVariants: true,
        variants: [
          { sku: `DUP-${uniqueSuffix}`, title: 'A', priceRwf: 12000 },
          { sku: `dup-${uniqueSuffix}`, title: 'B', priceRwf: 14000 },
        ],
      })
      .expect(400);

    // Prevent mass assignment of status via PATCH
    await request(app.getHttpServer())
      .patch(`/api/seller/products/${sellerProductId}`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ status: ProductStatus.PUBLISHED })
      .expect(400);

    // Draft must NOT be visible in public catalogue
    await request(app.getHttpServer())
      .get(`/api/catalogue/products/${sellerProductSlug}`)
      .expect(404);
  });

  it('prevents another seller from viewing, editing, or submitting seller1 product', async () => {
    await request(app.getHttpServer())
      .get(`/api/seller/products/${sellerProductId}`)
      .set('Authorization', `Bearer ${seller2Token}`)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/seller/products/${sellerProductId}`)
      .set('Authorization', `Bearer ${seller2Token}`)
      .send({ name: 'Hijacked Name' })
      .expect(404);

    await request(app.getHttpServer())
      .post(`/api/seller/products/${sellerProductId}/submit`)
      .set('Authorization', `Bearer ${seller2Token}`)
      .expect(404);
  });

  it('handles submission, rejection with reason, resubmission, approval, and public visibility', async () => {
    const submitRes = await request(app.getHttpServer())
      .post(`/api/seller/products/${sellerProductId}/submit`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .expect(200);
    expect(
      (submitRes.body as Envelope<{ status: ProductStatus }>).data.status,
    ).toBe(ProductStatus.PENDING_REVIEW);

    // Admin rejects with reason
    const rejectRes = await request(app.getHttpServer())
      .post(`/api/admin/catalogue/products/${sellerProductId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        rejectionReason: 'Please clarify ingredient list in description.',
      })
      .expect(200);
    const rejected = (
      rejectRes.body as Envelope<{
        status: ProductStatus;
        rejectionReason: string;
      }>
    ).data;
    expect(rejected.status).toBe(ProductStatus.REJECTED);
    expect(rejected.rejectionReason).toContain('ingredient');

    // Seller updates and resubmits
    await request(app.getHttpServer())
      .patch(`/api/seller/products/${sellerProductId}`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({
        description:
          'Dermatologist-tested warming botanical massage oil (sweet almond & vitamin E) in discreet packaging.',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/seller/products/${sellerProductId}/submit`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .expect(200);

    // Admin approves & publishes
    const approveRes = await request(app.getHttpServer())
      .post(`/api/admin/catalogue/products/${sellerProductId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      (approveRes.body as Envelope<{ status: ProductStatus }>).data.status,
    ).toBe(ProductStatus.PUBLISHED);

    // Now visible in public catalogue & by parent category
    const publicDetail = await request(app.getHttpServer())
      .get(`/api/catalogue/products/${sellerProductSlug}`)
      .expect(200);
    const pubData = (
      publicDetail.body as Envelope<{
        id: string;
        basePriceRwf: number;
        seller: { storeName: string };
      }>
    ).data;
    expect(pubData.id).toBe(sellerProductId);
    expect(pubData.basePriceRwf).toBe(24000);
    expect(pubData.seller.storeName).toContain('Seller One');

    const parentList = await request(app.getHttpServer())
      .get(`/api/catalogue/products?category=${parentCategoryId}`)
      .expect(200);
    expect(
      (
        parentList.body as Envelope<{ items: Array<{ id: string }> }>
      ).data.items.some((p) => p.id === sellerProductId),
    ).toBe(true);
  });

  it('allows Admin to create and manage TRENDY Official (PLATFORM) products and prevents seller edits', async () => {
    const platRes = await request(app.getHttpServer())
      .post('/api/admin/catalogue/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        categoryId: childCategoryId,
        name: `TRENDY Official Velvet ${uniqueSuffix}`,
        description:
          'Official TRENDY curated luxury intimate wellness essential.',
        basePriceRwf: 45000,
        isFeatured: true,
        publishImmediately: true,
      })
      .expect(201);

    const plat = (
      platRes.body as Envelope<{
        id: string;
        slug: string;
        status: ProductStatus;
        seller: { type: SellerType };
      }>
    ).data;
    platformProductId = plat.id;
    platformProductSlug = plat.slug;
    expect(plat.status).toBe(ProductStatus.PUBLISHED);
    expect(plat.seller.type).toBe(SellerType.PLATFORM);

    // Seller cannot edit PLATFORM product
    await request(app.getHttpServer())
      .patch(`/api/seller/products/${platformProductId}`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ name: 'Tampered' })
      .expect(404);

    // Public search finds PLATFORM product
    const searchRes = await request(app.getHttpServer())
      .get(
        `/api/catalogue/products?search=${encodeURIComponent(String(uniqueSuffix))}`,
      )
      .expect(200);
    const foundSlugs = (
      searchRes.body as Envelope<{ items: Array<{ slug: string }> }>
    ).data.items.map((i) => i.slug);
    expect(foundSlugs).toContain(platformProductSlug);
  });

  it('suspends a product, hides it from public, and blocks seller edits', async () => {
    await request(app.getHttpServer())
      .post(`/api/admin/catalogue/products/${sellerProductId}/suspend`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Compliance check required.' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/catalogue/products/${sellerProductSlug}`)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/seller/products/${sellerProductId}`)
      .set('Authorization', `Bearer ${seller1Token}`)
      .send({ name: 'Attempted Edit While Suspended' })
      .expect(403);
  });
});
