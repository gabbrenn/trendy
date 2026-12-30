import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ProductStatus,
  SellerStatus,
  type SellerType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AddCartItemDto,
  CartItemInputDto,
  MergeCartDto,
  UpdateCartItemDto,
} from './dto/cart.dto';

const MAX_ITEM_QUANTITY = 50;

export interface CartItemRawInput {
  id?: string;
  productId: string;
  variantId: string | null;
  quantity: number;
}

export interface ValidatedCartItem {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  unitPriceRwf: number;
  lineTotalRwf: number;
  isPurchasable: boolean;
  unavailableReason: string | null;
  product: {
    id: string;
    name: string;
    slug: string;
    primaryImageUrl: string | null;
    hasVariants: boolean;
    isAvailable: boolean;
  } | null;
  variant: {
    id: string;
    title: string;
    sku: string;
    isAvailable: boolean;
  } | null;
  seller: {
    id: string;
    storeName: string;
    slug: string;
    type: SellerType;
  } | null;
}

export interface ValidatedCartView {
  items: ValidatedCartItem[];
  itemCount: number;
  subtotalRwf: number;
  hasUnavailableItems: boolean;
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async validateGuestCart(
    items: CartItemInputDto[],
  ): Promise<ValidatedCartView> {
    const normalized = this.collapseInputItems(items);
    return this.buildValidatedCartView(
      normalized.map((item) => ({
        id: `${item.productId}:${item.variantId ?? 'base'}`,
        productId: item.productId,
        variantId: item.variantId ?? null,
        quantity: item.quantity,
      })),
    );
  }

  async getUserCart(userId: string): Promise<ValidatedCartView> {
    const cart = await this.getOrCreateUserCart(userId);
    return this.buildValidatedCartView(
      cart.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    );
  }

  async addItem(
    userId: string,
    dto: AddCartItemDto,
  ): Promise<ValidatedCartView> {
    const quantity = dto.quantity ?? 1;
    const variantId = dto.variantId ?? null;
    await this.assertPurchasableItem(dto.productId, variantId, quantity);

    const cart = await this.getOrCreateUserCart(userId);

    const existing = await this.prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        productId: dto.productId,
        variantId,
      },
    });

    if (existing) {
      const nextQuantity = Math.min(
        MAX_ITEM_QUANTITY,
        existing.quantity + quantity,
      );
      await this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: nextQuantity },
      });
    } else {
      await this.prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: dto.productId,
          variantId,
          quantity,
        },
      });
    }

    return this.getUserCart(userId);
  }

  async updateItemQuantity(
    userId: string,
    itemId: string,
    dto: UpdateCartItemDto,
  ): Promise<ValidatedCartView> {
    const cart = await this.getOrCreateUserCart(userId);
    const existing = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
    });
    if (!existing) {
      throw new NotFoundException('Cart item not found.');
    }

    await this.assertPurchasableItem(
      existing.productId,
      existing.variantId,
      dto.quantity,
    );

    await this.prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity: dto.quantity },
    });

    return this.getUserCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<ValidatedCartView> {
    const cart = await this.getOrCreateUserCart(userId);
    const existing = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Cart item not found.');
    }

    await this.prisma.cartItem.delete({ where: { id: existing.id } });
    return this.getUserCart(userId);
  }

  async clearCart(userId: string): Promise<ValidatedCartView> {
    const cart = await this.getOrCreateUserCart(userId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return this.getUserCart(userId);
  }

  async mergeGuestCart(
    userId: string,
    dto: MergeCartDto,
  ): Promise<{
    cart: ValidatedCartView;
    mergedCount: number;
    skippedCount: number;
  }> {
    const cart = await this.getOrCreateUserCart(userId);
    const collapsed = this.collapseInputItems(dto.items);

    let mergedCount = 0;
    let skippedCount = 0;

    for (const item of collapsed) {
      const variantId = item.variantId ?? null;
      try {
        await this.assertPurchasableItem(
          item.productId,
          variantId,
          item.quantity,
        );
      } catch {
        skippedCount += 1;
        continue;
      }

      const existing = await this.prisma.cartItem.findFirst({
        where: {
          cartId: cart.id,
          productId: item.productId,
          variantId,
        },
      });

      if (existing) {
        const nextQty = Math.min(
          MAX_ITEM_QUANTITY,
          existing.quantity + item.quantity,
        );
        await this.prisma.cartItem.update({
          where: { id: existing.id },
          data: { quantity: nextQty },
        });
      } else {
        await this.prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId: item.productId,
            variantId,
            quantity: Math.min(MAX_ITEM_QUANTITY, item.quantity),
          },
        });
      }
      mergedCount += 1;
    }

    const updatedCart = await this.getUserCart(userId);
    return { cart: updatedCart, mergedCount, skippedCount };
  }

  async buildValidatedCartView(
    rawItems: CartItemRawInput[],
  ): Promise<ValidatedCartView> {
    if (rawItems.length === 0) {
      return {
        items: [],
        itemCount: 0,
        subtotalRwf: 0,
        hasUnavailableItems: false,
      };
    }

    const productIds = Array.from(new Set(rawItems.map((i) => i.productId)));
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      include: {
        seller: {
          select: {
            id: true,
            storeName: true,
            slug: true,
            type: true,
            status: true,
          },
        },
        category: {
          select: { id: true, isActive: true },
        },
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

    const validatedItems: ValidatedCartItem[] = rawItems.map((raw) => {
      const product = productMap.get(raw.productId);
      const itemId = raw.id ?? `${raw.productId}:${raw.variantId ?? 'base'}`;

      if (!product) {
        return {
          id: itemId,
          productId: raw.productId,
          variantId: raw.variantId,
          quantity: raw.quantity,
          unitPriceRwf: 0,
          lineTotalRwf: 0,
          isPurchasable: false,
          unavailableReason: 'This product is no longer available.',
          product: null,
          variant: null,
          seller: null,
        };
      }

      const variant = raw.variantId
        ? (product.variants.find((v) => v.id === raw.variantId) ?? null)
        : null;

      let unavailableReason: string | null = null;
      if (product.status !== ProductStatus.PUBLISHED) {
        unavailableReason = 'This product is no longer published.';
      } else if (product.seller.status !== SellerStatus.ACTIVE) {
        unavailableReason = 'This seller store is currently unavailable.';
      } else if (!product.category.isActive) {
        unavailableReason = 'This product category is currently unavailable.';
      } else if (!product.isAvailable) {
        unavailableReason = 'This product is currently out of stock.';
      } else if (product.hasVariants) {
        if (!raw.variantId) {
          unavailableReason = 'Please select a product variant.';
        } else if (!variant || !variant.isActive) {
          unavailableReason = 'Selected variant is no longer available.';
        } else if (!variant.isAvailable) {
          unavailableReason = 'Selected variant is currently out of stock.';
        }
      } else if (
        raw.variantId &&
        (!variant || !variant.isActive || !variant.isAvailable)
      ) {
        unavailableReason = 'Selected variant is currently unavailable.';
      }

      const isPurchasable = unavailableReason === null;
      const unitPriceRwf = variant ? variant.priceRwf : product.basePriceRwf;
      const lineTotalRwf = isPurchasable ? unitPriceRwf * raw.quantity : 0;

      return {
        id: itemId,
        productId: product.id,
        variantId: variant ? variant.id : raw.variantId,
        quantity: raw.quantity,
        unitPriceRwf,
        lineTotalRwf,
        isPurchasable,
        unavailableReason,
        product: {
          id: product.id,
          name: product.name,
          slug: product.slug,
          primaryImageUrl: product.images[0]?.media.url ?? null,
          hasVariants: product.hasVariants,
          isAvailable: product.isAvailable,
        },
        variant: variant
          ? {
              id: variant.id,
              title: variant.title,
              sku: variant.sku,
              isAvailable: variant.isAvailable,
            }
          : null,
        seller: {
          id: product.seller.id,
          storeName: product.seller.storeName,
          slug: product.seller.slug,
          type: product.seller.type,
        },
      };
    });

    const itemCount = validatedItems.reduce((sum, i) => sum + i.quantity, 0);
    const subtotalRwf = validatedItems.reduce(
      (sum, i) => sum + i.lineTotalRwf,
      0,
    );
    const hasUnavailableItems = validatedItems.some((i) => !i.isPurchasable);

    return {
      items: validatedItems,
      itemCount,
      subtotalRwf,
      hasUnavailableItems,
    };
  }

  async assertPurchasableItem(
    productId: string,
    variantId: string | null,
    quantity: number,
  ): Promise<void> {
    if (quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
      throw new BadRequestException(
        `Quantity must be between 1 and ${MAX_ITEM_QUANTITY}.`,
      );
    }

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: {
        seller: { select: { status: true } },
        category: { select: { isActive: true } },
        variants: {
          select: { id: true, isActive: true, isAvailable: true },
        },
      },
    });

    if (
      !product ||
      product.status !== ProductStatus.PUBLISHED ||
      product.seller.status !== SellerStatus.ACTIVE ||
      !product.category.isActive
    ) {
      throw new BadRequestException(
        'This product is not available for purchase.',
      );
    }

    if (!product.isAvailable) {
      throw new BadRequestException('This product is currently out of stock.');
    }

    if (product.hasVariants) {
      if (!variantId) {
        throw new BadRequestException('Please select a product variant.');
      }
      const variant = product.variants.find((v) => v.id === variantId);
      if (!variant || !variant.isActive) {
        throw new BadRequestException('Selected product variant is invalid.');
      }
      if (!variant.isAvailable) {
        throw new BadRequestException(
          'Selected product variant is currently out of stock.',
        );
      }
    } else if (variantId) {
      const variant = product.variants.find((v) => v.id === variantId);
      if (!variant || !variant.isActive || !variant.isAvailable) {
        throw new BadRequestException(
          'Selected product variant is not available.',
        );
      }
    }
  }

  private async getOrCreateUserCart(userId: string) {
    const existing = await this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: { orderBy: [{ createdAt: 'asc' }] },
      },
    });
    if (existing) return existing;

    try {
      return await this.prisma.cart.create({
        data: { userId },
        include: {
          items: { orderBy: [{ createdAt: 'asc' }] },
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const refetched = await this.prisma.cart.findUnique({
          where: { userId },
          include: {
            items: { orderBy: [{ createdAt: 'asc' }] },
          },
        });
        if (refetched) return refetched;
      }
      throw err;
    }
  }

  private collapseInputItems(items: CartItemInputDto[]): CartItemInputDto[] {
    const map = new Map<string, CartItemInputDto>();
    for (const item of items) {
      const key = `${item.productId}:${item.variantId ?? 'base'}`;
      const existing = map.get(key);
      if (existing) {
        existing.quantity = Math.min(
          MAX_ITEM_QUANTITY,
          existing.quantity + item.quantity,
        );
      } else {
        map.set(key, {
          productId: item.productId,
          variantId: item.variantId,
          quantity: Math.min(MAX_ITEM_QUANTITY, item.quantity),
        });
      }
    }
    return Array.from(map.values());
  }
}
