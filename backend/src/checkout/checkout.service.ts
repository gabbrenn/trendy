import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OrderStatus,
  PaymentStatus,
  Prisma,
  ProductStatus,
  SellerStatus,
  type SellerType,
} from '@prisma/client';
import { randomBytes } from 'crypto';
import { CartService, type ValidatedCartView } from '../cart/cart.service';
import type { CartItemInputDto } from '../cart/dto/cart.dto';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateGuestOrderDto,
  CreateOrderDto,
  DeliveryAddressInputDto,
  ListOrdersQueryDto,
} from './dto/checkout.dto';

interface DeliverySnapshot {
  recipientName: string;
  phone: string;
  country: string;
  province: string;
  district: string;
  sector: string | null;
  streetAddress: string;
  deliveryInstructions: string | null;
}

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cartService: CartService,
    private readonly config: ConfigService,
  ) {}

  getDeliveryFeeConfig(): {
    deliveryFeeRwf: number;
    deliveryFeeConfigured: boolean;
  } {
    const raw = this.config.get<string>('DEFAULT_DELIVERY_FEE_RWF')?.trim();
    if (!raw) {
      return { deliveryFeeRwf: 0, deliveryFeeConfigured: false };
    }
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 0) {
      return { deliveryFeeRwf: 0, deliveryFeeConfigured: false };
    }
    return { deliveryFeeRwf: parsed, deliveryFeeConfigured: true };
  }

  async previewAuthenticatedCheckout(userId: string) {
    const cart = await this.cartService.getUserCart(userId);
    return this.buildCheckoutPreview(cart);
  }

  async previewGuestCheckout(items: CartItemInputDto[]) {
    const cart = await this.cartService.validateGuestCart(items);
    return this.buildCheckoutPreview(cart);
  }

  async createAuthenticatedOrder(userId: string, dto: CreateOrderDto) {
    const key = dto.idempotencyKey.trim();
    const existingByKey = await this.prisma.order.findUnique({
      where: { idempotencyKey: key },
      include: this.orderInclude(),
    });
    if (existingByKey) {
      if (existingByKey.userId !== userId) {
        throw new ConflictException('Idempotency key conflict.');
      }
      return { order: this.mapOrder(existingByKey), deduplicated: true };
    }

    const delivery = await this.resolveAuthenticatedDelivery(userId, dto);
    const prefs = await this.prisma.customerPreference.findUnique({
      where: { userId },
      select: { discreetPackaging: true, discreetBilling: true },
    });

    const discreetPackaging =
      dto.discreetPackaging ?? prefs?.discreetPackaging ?? true;
    const discreetBilling =
      dto.discreetBilling ?? prefs?.discreetBilling ?? true;

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const cart = await tx.cart.findUnique({
          where: { userId },
          include: {
            items: { orderBy: [{ createdAt: 'asc' }] },
          },
        });

        if (!cart || cart.items.length === 0) {
          throw new BadRequestException('Your shopping cart is empty.');
        }

        const order = await this.createOrderRecordInTx(tx, {
          idempotencyKey: key,
          userId,
          guestName: null,
          guestEmail: null,
          guestPhone: null,
          delivery,
          discreetPackaging,
          discreetBilling,
          rawItems: cart.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        });

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        return order;
      }, { maxWait: 10_000, timeout: 20_000 });

      return { order: this.mapOrder(created), deduplicated: false };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const existing = await this.prisma.order.findUnique({
          where: { idempotencyKey: key },
          include: this.orderInclude(),
        });
        if (existing && existing.userId === userId) {
          return { order: this.mapOrder(existing), deduplicated: true };
        }
      }
      throw err;
    }
  }

  async createGuestOrder(dto: CreateGuestOrderDto) {
    const key = dto.idempotencyKey.trim();
    const existingByKey = await this.prisma.order.findUnique({
      where: { idempotencyKey: key },
      include: this.orderInclude(),
    });
    if (existingByKey) {
      if (
        existingByKey.userId !== null ||
        existingByKey.guestEmail !== dto.guestEmail.trim().toLowerCase()
      ) {
        throw new ConflictException('Idempotency key conflict.');
      }
      return { order: this.mapOrder(existingByKey), deduplicated: true };
    }

    const delivery = this.normalizeDeliveryInput(dto.deliveryAddress);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        return this.createOrderRecordInTx(tx, {
          idempotencyKey: key,
          userId: null,
          guestName: dto.guestName.trim(),
          guestEmail: dto.guestEmail.trim().toLowerCase(),
          guestPhone: dto.guestPhone.trim(),
          delivery,
          discreetPackaging: dto.discreetPackaging ?? true,
          discreetBilling: dto.discreetBilling ?? true,
          rawItems: dto.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId ?? null,
            quantity: i.quantity,
          })),
        });
      }, { maxWait: 10_000, timeout: 20_000 });

      return { order: this.mapOrder(created), deduplicated: false };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const existing = await this.prisma.order.findUnique({
          where: { idempotencyKey: key },
          include: this.orderInclude(),
        });
        if (existing && existing.userId === null) {
          return { order: this.mapOrder(existing), deduplicated: true };
        }
      }
      throw err;
    }
  }

  async listCustomerOrders(userId: string, query: ListOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 15;
    const where: Prisma.OrderWhereInput = {
      userId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: this.orderInclude(),
      }),
    ]);

    return {
      items: rows.map((row) => this.mapOrder(row)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getCustomerOrder(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, userId },
      include: this.orderInclude(),
    });
    if (!order) {
      throw new NotFoundException('Order not found.');
    }
    return this.mapOrder(order);
  }

  async listAdminOrders(query: ListOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.OrderWhereInput = query.status
      ? { status: query.status }
      : {};

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: this.orderInclude(),
      }),
    ]);

    return {
      items: rows.map((row) => this.mapOrder(row)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  private buildCheckoutPreview(cart: ValidatedCartView) {
    const { deliveryFeeRwf, deliveryFeeConfigured } =
      this.getDeliveryFeeConfig();
    const discountRwf = 0;
    const totalRwf = cart.subtotalRwf + deliveryFeeRwf - discountRwf;

    const sellerGroupMap = new Map<
      string,
      {
        sellerId: string;
        storeName: string;
        sellerType: SellerType;
        subtotalRwf: number;
        items: ValidatedCartView['items'];
      }
    >();

    for (const item of cart.items) {
      if (!item.seller) continue;
      const existing = sellerGroupMap.get(item.seller.id);
      if (existing) {
        existing.subtotalRwf += item.lineTotalRwf;
        existing.items.push(item);
      } else {
        sellerGroupMap.set(item.seller.id, {
          sellerId: item.seller.id,
          storeName: item.seller.storeName,
          sellerType: item.seller.type,
          subtotalRwf: item.lineTotalRwf,
          items: [item],
        });
      }
    }

    return {
      cart,
      sellerGroups: Array.from(sellerGroupMap.values()),
      subtotalRwf: cart.subtotalRwf,
      deliveryFeeRwf,
      deliveryFeeConfigured,
      discountRwf,
      totalRwf,
      currency: 'RWF',
      canPlaceOrder: cart.items.length > 0 && !cart.hasUnavailableItems,
    };
  }

  private async resolveAuthenticatedDelivery(
    userId: string,
    dto: CreateOrderDto,
  ): Promise<DeliverySnapshot> {
    if (dto.addressId) {
      const address = await this.prisma.customerAddress.findFirst({
        where: { id: dto.addressId, userId },
      });
      if (!address) {
        throw new BadRequestException(
          'Selected delivery address was not found.',
        );
      }
      return {
        recipientName: address.recipientName,
        phone: address.phone,
        country: address.country,
        province: address.province,
        district: address.district,
        sector: address.sector,
        streetAddress: address.streetAddress,
        deliveryInstructions: address.deliveryInstructions,
      };
    }

    if (dto.deliveryAddress) {
      return this.normalizeDeliveryInput(dto.deliveryAddress);
    }

    throw new BadRequestException(
      'Please select a saved delivery address or provide a new delivery address.',
    );
  }

  private normalizeDeliveryInput(
    input: DeliveryAddressInputDto,
  ): DeliverySnapshot {
    return {
      recipientName: input.recipientName.trim(),
      phone: input.phone.trim(),
      country: input.country?.trim() || 'Rwanda',
      province: input.province.trim(),
      district: input.district.trim(),
      sector: input.sector?.trim() || null,
      streetAddress: input.streetAddress.trim(),
      deliveryInstructions: input.deliveryInstructions?.trim() || null,
    };
  }

  private async createOrderRecordInTx(
    tx: Prisma.TransactionClient,
    params: {
      idempotencyKey: string;
      userId: string | null;
      guestName: string | null;
      guestEmail: string | null;
      guestPhone: string | null;
      delivery: DeliverySnapshot;
      discreetPackaging: boolean;
      discreetBilling: boolean;
      rawItems: Array<{
        productId: string;
        variantId: string | null;
        quantity: number;
      }>;
    },
  ) {
    if (params.rawItems.length === 0) {
      throw new BadRequestException(
        'Cannot place an order with an empty cart.',
      );
    }

    const collapsed = new Map<
      string,
      { productId: string; variantId: string | null; quantity: number }
    >();
    for (const item of params.rawItems) {
      const key = `${item.productId}:${item.variantId ?? 'base'}`;
      const prev = collapsed.get(key);
      if (prev) {
        prev.quantity = Math.min(50, prev.quantity + item.quantity);
      } else {
        collapsed.set(key, { ...item });
      }
    }

    const productIds = Array.from(
      new Set(Array.from(collapsed.values()).map((i) => i.productId)),
    );
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
      include: {
        seller: {
          select: {
            id: true,
            storeName: true,
            type: true,
            status: true,
          },
        },
        category: { select: { isActive: true } },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
          include: { media: { select: { url: true } } },
        },
        variants: {
          select: {
            id: true,
            title: true,
            sku: true,
            priceRwf: true,
            isActive: true,
            isAvailable: true,
          },
        },
      },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));

    interface PreparedLine {
      sellerId: string;
      sellerType: SellerType;
      sellerName: string;
      productId: string;
      variantId: string | null;
      productName: string;
      productSlug: string;
      variantTitle: string | null;
      sku: string | null;
      imageUrl: string | null;
      unitPriceRwf: number;
      quantity: number;
      lineTotalRwf: number;
    }

    const preparedLines: PreparedLine[] = [];

    for (const item of collapsed.values()) {
      const product = productMap.get(item.productId);
      if (
        !product ||
        product.status !== ProductStatus.PUBLISHED ||
        product.seller.status !== SellerStatus.ACTIVE ||
        !product.category.isActive ||
        !product.isAvailable
      ) {
        throw new BadRequestException(
          product
            ? `"${product.name}" is no longer available for purchase.`
            : 'One or more products in your cart are no longer available.',
        );
      }

      const variant = item.variantId
        ? (product.variants.find((v) => v.id === item.variantId) ?? null)
        : null;

      if (product.hasVariants) {
        if (!variant || !variant.isActive || !variant.isAvailable) {
          throw new BadRequestException(
            `Selected variant for "${product.name}" is no longer available.`,
          );
        }
      } else if (
        item.variantId &&
        (!variant || !variant.isActive || !variant.isAvailable)
      ) {
        throw new BadRequestException(
          `Selected variant for "${product.name}" is no longer available.`,
        );
      }

      const unitPriceRwf = variant ? variant.priceRwf : product.basePriceRwf;
      const lineTotalRwf = unitPriceRwf * item.quantity;

      preparedLines.push({
        sellerId: product.seller.id,
        sellerType: product.seller.type,
        sellerName: product.seller.storeName,
        productId: product.id,
        variantId: variant ? variant.id : null,
        productName: product.name,
        productSlug: product.slug,
        variantTitle: variant ? variant.title : null,
        sku: variant ? variant.sku : null,
        imageUrl: product.images[0]?.media.url ?? null,
        unitPriceRwf,
        quantity: item.quantity,
        lineTotalRwf,
      });
    }

    const subtotalRwf = preparedLines.reduce(
      (sum, l) => sum + l.lineTotalRwf,
      0,
    );
    const { deliveryFeeRwf, deliveryFeeConfigured } =
      this.getDeliveryFeeConfig();
    const discountRwf = 0;
    const totalRwf = subtotalRwf + deliveryFeeRwf - discountRwf;

    const orderNumber = this.generateOrderNumber();

    const order = await tx.order.create({
      data: {
        orderNumber,
        idempotencyKey: params.idempotencyKey,
        userId: params.userId,
        guestName: params.guestName,
        guestEmail: params.guestEmail,
        guestPhone: params.guestPhone,
        status: OrderStatus.PENDING_PAYMENT,
        paymentStatus: PaymentStatus.UNPAID,
        currency: 'RWF',
        subtotalRwf,
        deliveryFeeRwf,
        deliveryFeeConfigured,
        discountRwf,
        totalRwf,
        deliveryRecipientName: params.delivery.recipientName,
        deliveryPhone: params.delivery.phone,
        deliveryCountry: params.delivery.country,
        deliveryProvince: params.delivery.province,
        deliveryDistrict: params.delivery.district,
        deliverySector: params.delivery.sector,
        deliveryStreetAddress: params.delivery.streetAddress,
        deliveryInstructions: params.delivery.deliveryInstructions,
        discreetPackaging: params.discreetPackaging,
        discreetBilling: params.discreetBilling,
      },
    });

    const linesBySeller = new Map<string, PreparedLine[]>();
    for (const line of preparedLines) {
      const existing = linesBySeller.get(line.sellerId);
      if (existing) {
        existing.push(line);
      } else {
        linesBySeller.set(line.sellerId, [line]);
      }
    }

    for (const [sellerId, sellerLines] of linesBySeller.entries()) {
      const sellerSubtotal = sellerLines.reduce(
        (sum, l) => sum + l.lineTotalRwf,
        0,
      );
      const sellerOrder = await tx.sellerOrder.create({
        data: {
          orderId: order.id,
          sellerId,
          sellerType: sellerLines[0].sellerType,
          sellerNameSnapshot: sellerLines[0].sellerName,
          subtotalRwf: sellerSubtotal,
          status: OrderStatus.PENDING_PAYMENT,
        },
      });

      await tx.orderItem.createMany({
        data: sellerLines.map((l) => ({
          orderId: order.id,
          sellerOrderId: sellerOrder.id,
          sellerId: l.sellerId,
          sellerType: l.sellerType,
          productId: l.productId,
          variantId: l.variantId,
          productNameSnapshot: l.productName,
          productSlugSnapshot: l.productSlug,
          variantTitleSnapshot: l.variantTitle,
          skuSnapshot: l.sku,
          imageUrlSnapshot: l.imageUrl,
          unitPriceRwf: l.unitPriceRwf,
          quantity: l.quantity,
          lineTotalRwf: l.lineTotalRwf,
        })),
      });
    }

    return tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: this.orderInclude(),
    });
  }

  private generateOrderNumber(): string {
    const now = new Date();
    const datePart = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}`;
    const rand = randomBytes(3).toString('hex').toUpperCase();
    return `TRD-${datePart}-${rand}`;
  }

  private orderInclude() {
    return {
      sellerOrders: {
        orderBy: [{ createdAt: 'asc' as const }],
        include: {
          items: {
            orderBy: [{ createdAt: 'asc' as const }],
          },
        },
      },
    };
  }

  private mapOrder(
    order: Prisma.OrderGetPayload<{
      include: ReturnType<CheckoutService['orderInclude']>;
    }>,
  ) {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      currency: order.currency,
      subtotalRwf: order.subtotalRwf,
      deliveryFeeRwf: order.deliveryFeeRwf,
      deliveryFeeConfigured: order.deliveryFeeConfigured,
      discountRwf: order.discountRwf,
      totalRwf: order.totalRwf,
      discreetPackaging: order.discreetPackaging,
      discreetBilling: order.discreetBilling,
      deliveryAddress: {
        recipientName: order.deliveryRecipientName,
        phone: order.deliveryPhone,
        country: order.deliveryCountry,
        province: order.deliveryProvince,
        district: order.deliveryDistrict,
        sector: order.deliverySector,
        streetAddress: order.deliveryStreetAddress,
        deliveryInstructions: order.deliveryInstructions,
      },
      createdAt: order.createdAt.toISOString(),
      sellerOrders: order.sellerOrders.map((so) => ({
        id: so.id,
        sellerId: so.sellerId,
        sellerType: so.sellerType,
        sellerName: so.sellerNameSnapshot,
        subtotalRwf: so.subtotalRwf,
        status: so.status,
        items: so.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          variantId: item.variantId,
          productName: item.productNameSnapshot,
          productSlug: item.productSlugSnapshot,
          variantTitle: item.variantTitleSnapshot,
          sku: item.skuSnapshot,
          imageUrl: item.imageUrlSnapshot,
          unitPriceRwf: item.unitPriceRwf,
          quantity: item.quantity,
          lineTotalRwf: item.lineTotalRwf,
        })),
      })),
    };
  }
}
