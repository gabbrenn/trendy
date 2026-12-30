import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OrderStatus,
  PaymentStatus,
  ProductStatus,
  SellerStatus,
  SellerType,
} from '@prisma/client';
import { CartService } from '../cart/cart.service';
import type { PrismaService } from '../prisma/prisma.service';
import { CheckoutService } from './checkout.service';

describe('CartService & CheckoutService', () => {
  let prisma: {
    product: { findMany: jest.Mock; findUnique: jest.Mock };
    cart: { findUnique: jest.Mock; create: jest.Mock };
    cartItem: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      deleteMany: jest.Mock;
    };
    customerAddress: { findFirst: jest.Mock };
    customerPreference: { findUnique: jest.Mock };
    order: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    sellerOrder: { create: jest.Mock };
    orderItem: { createMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let cartService: CartService;
  let checkoutService: CheckoutService;
  let envMap: Record<string, string | undefined>;

  beforeEach(() => {
    envMap = {};
    prisma = {
      product: { findMany: jest.fn(), findUnique: jest.fn() },
      cart: { findUnique: jest.fn(), create: jest.fn() },
      cartItem: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      customerAddress: { findFirst: jest.fn() },
      customerPreference: { findUnique: jest.fn().mockResolvedValue(null) },
      order: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn(),
        create: jest.fn(),
        findUniqueOrThrow: jest.fn(),
      },
      sellerOrder: { create: jest.fn() },
      orderItem: { createMany: jest.fn() },
      $transaction: jest.fn(async (arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: unknown) => Promise<unknown>)(prisma);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    const configMock = {
      get: jest.fn((key: string) => envMap[key]),
    } as unknown as ConfigService;

    cartService = new CartService(prisma as unknown as PrismaService);
    checkoutService = new CheckoutService(
      prisma as unknown as PrismaService,
      cartService,
      configMock,
    );
  });

  it('rejects adding unpublished or unavailable products to cart', async () => {
    prisma.product.findUnique.mockResolvedValueOnce({
      id: 'prod-draft',
      status: ProductStatus.DRAFT,
      isAvailable: true,
      hasVariants: false,
      seller: { status: SellerStatus.ACTIVE },
      category: { isActive: true },
      variants: [],
    });

    await expect(
      cartService.addItem('user-1', { productId: 'prod-draft', quantity: 1 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('merges guest cart items without duplicates and skips unavailable items', async () => {
    prisma.cart.findUnique.mockResolvedValue({
      id: 'cart-1',
      userId: 'user-1',
      items: [],
    });

    prisma.product.findUnique
      .mockResolvedValueOnce({
        id: 'prod-ok',
        status: ProductStatus.PUBLISHED,
        isAvailable: true,
        hasVariants: false,
        seller: { status: SellerStatus.ACTIVE },
        category: { isActive: true },
        variants: [],
      })
      .mockResolvedValueOnce({
        id: 'prod-bad',
        status: ProductStatus.SUSPENDED,
        isAvailable: false,
        hasVariants: false,
        seller: { status: SellerStatus.ACTIVE },
        category: { isActive: true },
        variants: [],
      });

    prisma.cartItem.findFirst.mockResolvedValueOnce({
      id: 'ci-1',
      quantity: 2,
    });
    prisma.product.findMany.mockResolvedValue([]);

    const res = await cartService.mergeGuestCart('user-1', {
      items: [
        { productId: 'prod-ok', quantity: 3 },
        { productId: 'prod-bad', quantity: 1 },
      ],
    });

    expect(res.mergedCount).toBe(1);
    expect(res.skippedCount).toBe(1);
    expect(prisma.cartItem.update).toHaveBeenCalledWith({
      where: { id: 'ci-1' },
      data: { quantity: 5 },
    });
  });

  it('reports deliveryFeeConfigured=false when DEFAULT_DELIVERY_FEE_RWF is unset', () => {
    expect(checkoutService.getDeliveryFeeConfig()).toEqual({
      deliveryFeeRwf: 0,
      deliveryFeeConfigured: false,
    });

    envMap.DEFAULT_DELIVERY_FEE_RWF = '2500';
    expect(checkoutService.getDeliveryFeeConfig()).toEqual({
      deliveryFeeRwf: 2500,
      deliveryFeeConfigured: true,
    });
  });

  it('creates multi-seller pending-payment order with backend prices and clears cart', async () => {
    envMap.DEFAULT_DELIVERY_FEE_RWF = '2000';

    prisma.customerAddress.findFirst.mockResolvedValueOnce({
      id: 'addr-1',
      recipientName: 'Alice',
      phone: '+250788111222',
      country: 'Rwanda',
      province: 'Kigali City',
      district: 'Gasabo',
      sector: 'Kimironko',
      streetAddress: 'KG 11 Ave',
      deliveryInstructions: null,
    });

    prisma.cart.findUnique.mockResolvedValueOnce({
      id: 'cart-1',
      userId: 'user-1',
      items: [
        { productId: 'p-seller', variantId: 'v-1', quantity: 2 },
        { productId: 'p-platform', variantId: null, quantity: 1 },
      ],
    });

    prisma.product.findMany.mockResolvedValueOnce([
      {
        id: 'p-seller',
        name: 'Silk Set',
        slug: 'silk-set',
        status: ProductStatus.PUBLISHED,
        isAvailable: true,
        hasVariants: true,
        basePriceRwf: 10000,
        seller: {
          id: 's-indep',
          storeName: 'Kigali Glow',
          type: SellerType.INDEPENDENT,
          status: SellerStatus.ACTIVE,
        },
        category: { isActive: true },
        images: [{ media: { url: '/api/media/1' } }],
        variants: [
          {
            id: 'v-1',
            title: 'Medium / Burgundy',
            sku: 'KG-M-BURG',
            priceRwf: 15000,
            isActive: true,
            isAvailable: true,
          },
        ],
      },
      {
        id: 'p-platform',
        name: 'TRENDY Gel',
        slug: 'trendy-gel',
        status: ProductStatus.PUBLISHED,
        isAvailable: true,
        hasVariants: false,
        basePriceRwf: 12000,
        seller: {
          id: 's-plat',
          storeName: 'TRENDY Official',
          type: SellerType.PLATFORM,
          status: SellerStatus.ACTIVE,
        },
        category: { isActive: true },
        images: [],
        variants: [],
      },
    ]);

    prisma.order.create.mockResolvedValueOnce({ id: 'ord-1' });
    prisma.sellerOrder.create
      .mockResolvedValueOnce({ id: 'so-1' })
      .mockResolvedValueOnce({ id: 'so-2' });

    const finalOrderRow = {
      id: 'ord-1',
      orderNumber: 'TRD-20261229-ABC123',
      status: OrderStatus.PENDING_PAYMENT,
      paymentStatus: PaymentStatus.UNPAID,
      currency: 'RWF',
      subtotalRwf: 42000,
      deliveryFeeRwf: 2000,
      deliveryFeeConfigured: true,
      discountRwf: 0,
      totalRwf: 44000,
      discreetPackaging: true,
      discreetBilling: true,
      deliveryRecipientName: 'Alice',
      deliveryPhone: '+250788111222',
      deliveryCountry: 'Rwanda',
      deliveryProvince: 'Kigali City',
      deliveryDistrict: 'Gasabo',
      deliverySector: 'Kimironko',
      deliveryStreetAddress: 'KG 11 Ave',
      deliveryInstructions: null,
      createdAt: new Date(),
      sellerOrders: [],
    };
    prisma.order.findUniqueOrThrow.mockResolvedValueOnce(finalOrderRow);

    const res = await checkoutService.createAuthenticatedOrder('user-1', {
      idempotencyKey: 'idem-key-123456',
      addressId: 'addr-1',
    });

    expect(res.deduplicated).toBe(false);
    expect(res.order.totalRwf).toBe(44000);
    expect(res.order.status).toBe(OrderStatus.PENDING_PAYMENT);
    expect(prisma.sellerOrder.create).toHaveBeenCalledTimes(2);
    expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith({
      where: { cartId: 'cart-1' },
    });
  });

  it('returns existing order on duplicate idempotencyKey without creating a second order', async () => {
    prisma.order.findUnique.mockResolvedValueOnce({
      id: 'ord-existing',
      userId: 'user-1',
      orderNumber: 'TRD-20261229-EXISTING',
      status: OrderStatus.PENDING_PAYMENT,
      paymentStatus: PaymentStatus.UNPAID,
      currency: 'RWF',
      subtotalRwf: 12000,
      deliveryFeeRwf: 0,
      deliveryFeeConfigured: false,
      discountRwf: 0,
      totalRwf: 12000,
      discreetPackaging: true,
      discreetBilling: true,
      deliveryRecipientName: 'Alice',
      deliveryPhone: '+250788111222',
      deliveryCountry: 'Rwanda',
      deliveryProvince: 'Kigali City',
      deliveryDistrict: 'Gasabo',
      deliverySector: null,
      deliveryStreetAddress: 'KG 11 Ave',
      deliveryInstructions: null,
      createdAt: new Date(),
      sellerOrders: [],
    });

    const res = await checkoutService.createAuthenticatedOrder('user-1', {
      idempotencyKey: 'idem-dup-123456',
      addressId: 'addr-1',
    });

    expect(res.deduplicated).toBe(true);
    expect(res.order.id).toBe('ord-existing');
    expect(prisma.order.create).not.toHaveBeenCalled();
  });

  it('prevents customer from accessing another customer order', async () => {
    prisma.order.findFirst.mockResolvedValueOnce(null);

    await expect(
      checkoutService.getCustomerOrder('other-user', 'ord-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
