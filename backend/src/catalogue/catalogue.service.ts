import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MediaVisibility,
  Prisma,
  ProductStatus,
  SellerStatus,
  SellerType,
} from '@prisma/client';
import { MediaService, type UploadedImageFile } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AdminProductsQueryDto,
  CreateCategoryDto,
  CreateProductDto,
  PublicProductsQueryDto,
  RejectProductDto,
  SellerProductsQueryDto,
  UpdateCategoryDto,
  UpdateProductDto,
  UpsertVariantDto,
} from './dto/catalogue.dto';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PUBLIC_PRODUCT_SELECT = {
  id: true,
  name: true,
  slug: true,
  shortDescription: true,
  description: true,
  brand: true,
  basePriceRwf: true,
  compareAtPriceRwf: true,
  hasVariants: true,
  isFeatured: true,
  isAvailable: true,
  seoTitle: true,
  seoDescription: true,
  publishedAt: true,
  createdAt: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      parent: {
        select: { id: true, name: true, slug: true },
      },
    },
  },
  seller: {
    select: {
      id: true,
      storeName: true,
      slug: true,
      type: true,
    },
  },
  images: {
    orderBy: [
      { isPrimary: 'desc' },
      { sortOrder: 'asc' },
      { createdAt: 'asc' },
    ],
    select: {
      id: true,
      altText: true,
      isPrimary: true,
      sortOrder: true,
      media: {
        select: { id: true, url: true },
      },
    },
  },
  variants: {
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      sku: true,
      title: true,
      size: true,
      color: true,
      attributes: true,
      priceRwf: true,
      compareAtPriceRwf: true,
      isAvailable: true,
    },
  },
} satisfies Prisma.ProductSelect;

const MANAGEMENT_PRODUCT_INCLUDE = {
  category: {
    select: { id: true, name: true, slug: true },
  },
  seller: {
    select: { id: true, storeName: true, slug: true, type: true, status: true },
  },
  reviewedBy: {
    select: { id: true, firstName: true, lastName: true, email: true },
  },
  images: {
    orderBy: [
      { isPrimary: 'desc' },
      { sortOrder: 'asc' },
      { createdAt: 'asc' },
    ],
    select: {
      id: true,
      mediaId: true,
      altText: true,
      isPrimary: true,
      sortOrder: true,
      media: { select: { id: true, url: true } },
    },
  },
  variants: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.ProductInclude;

@Injectable()
export class CatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService,
  ) {}

  // =========================================================================
  // PUBLIC STOREFRONT CATALOGUE
  // =========================================================================

  async listPublicCategories() {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        imageMedia: { select: { url: true } },
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            imageMedia: { select: { url: true } },
          },
        },
      },
    });

    return categories.map(({ imageMedia, children, ...cat }) => ({
      ...cat,
      imageUrl: imageMedia?.url ?? null,
      children: children.map(({ imageMedia: childMedia, ...child }) => ({
        ...child,
        imageUrl: childMedia?.url ?? null,
      })),
    }));
  }

  async listPublicProducts(query: PublicProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const search = query.search?.trim();

    let categoryFilterIds: string[] | undefined;
    if (query.category?.trim()) {
      const catKey = query.category.trim();
      const cat = await this.prisma.category.findFirst({
        where: UUID_REGEX.test(catKey)
          ? { id: catKey, isActive: true }
          : { slug: catKey, isActive: true },
        select: {
          id: true,
          children: {
            where: { isActive: true },
            select: { id: true },
          },
        },
      });

      if (!cat) {
        return {
          items: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        };
      }
      categoryFilterIds = [cat.id, ...cat.children.map((c) => c.id)];
    }

    const priceFilter: Prisma.IntFilter = {};
    if (query.minPrice !== undefined) priceFilter.gte = query.minPrice;
    if (query.maxPrice !== undefined) priceFilter.lte = query.maxPrice;

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.PUBLISHED,
      seller: { status: SellerStatus.ACTIVE },
      category: { isActive: true },
      ...(categoryFilterIds ? { categoryId: { in: categoryFilterIds } } : {}),
      ...(query.inStock === 'true' ? { isAvailable: true } : {}),
      ...(query.featured === 'true' ? { isFeatured: true } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? { basePriceRwf: priceFilter }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { shortDescription: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { brand: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      query.sort === 'price_asc'
        ? [{ basePriceRwf: 'asc' }, { createdAt: 'desc' }]
        : query.sort === 'price_desc'
          ? [{ basePriceRwf: 'desc' }, { createdAt: 'desc' }]
          : query.sort === 'name_asc'
            ? [{ name: 'asc' }]
            : [
                { isFeatured: 'desc' },
                { publishedAt: 'desc' },
                { createdAt: 'desc' },
              ];

    const [total, rows] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: PUBLIC_PRODUCT_SELECT,
      }),
    ]);

    return {
      items: rows.map((p) => this.mapPublicProduct(p)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getPublicProduct(slugOrId: string) {
    const key = slugOrId.trim();
    const product = await this.prisma.product.findFirst({
      where: {
        status: ProductStatus.PUBLISHED,
        seller: { status: SellerStatus.ACTIVE },
        category: { isActive: true },
        ...(UUID_REGEX.test(key) ? { id: key } : { slug: key }),
      },
      select: PUBLIC_PRODUCT_SELECT,
    });

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    return this.mapPublicProduct(product);
  }

  // =========================================================================
  // INDEPENDENT SELLER PRODUCT MANAGEMENT
  // =========================================================================

  async listSellerProducts(userId: string, query: SellerProductsQueryDto) {
    const seller = await this.requireActiveIndependentSeller(userId);
    return this.queryManagedProducts({
      ...query,
      sellerId: seller.id,
    });
  }

  async getSellerProduct(userId: string, productId: string) {
    const seller = await this.requireActiveIndependentSeller(userId);
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    return this.mapManagedProduct(product);
  }

  async createSellerProduct(userId: string, dto: CreateProductDto) {
    const seller = await this.requireActiveIndependentSeller(userId);
    return this.createProductForSeller(seller.id, dto, false);
  }

  async updateSellerProduct(
    userId: string,
    productId: string,
    dto: UpdateProductDto,
  ) {
    const seller = await this.requireActiveIndependentSeller(userId);
    const existing = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
      include: { variants: true },
    });

    if (!existing) {
      throw new NotFoundException('Product not found.');
    }

    if (existing.status === ProductStatus.SUSPENDED) {
      throw new ForbiddenException(
        'Suspended products cannot be edited by the seller.',
      );
    }

    const resetToReview =
      existing.status === ProductStatus.PUBLISHED &&
      (dto.name !== undefined ||
        dto.description !== undefined ||
        dto.categoryId !== undefined ||
        dto.basePriceRwf !== undefined ||
        dto.variants !== undefined);

    return this.updateProductRecord(
      existing,
      dto,
      false,
      resetToReview ? ProductStatus.PENDING_REVIEW : existing.status,
    );
  }

  async submitProductForReview(userId: string, productId: string) {
    const seller = await this.requireActiveIndependentSeller(userId);
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
      include: { variants: { where: { isActive: true } } },
    });

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    if (
      product.status !== ProductStatus.DRAFT &&
      product.status !== ProductStatus.REJECTED
    ) {
      throw new BadRequestException(
        'Only draft or rejected products can be submitted for review.',
      );
    }

    if (product.hasVariants && product.variants.length === 0) {
      throw new BadRequestException(
        'Please add at least one active variant before submitting for review.',
      );
    }

    const updated = await this.prisma.product.update({
      where: { id: product.id },
      data: {
        status: ProductStatus.PENDING_REVIEW,
        rejectionReason: null,
      },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });

    return this.mapManagedProduct(updated);
  }

  async archiveSellerProduct(userId: string, productId: string) {
    const seller = await this.requireActiveIndependentSeller(userId);
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
      select: { id: true, status: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    if (product.status === ProductStatus.SUSPENDED) {
      throw new ForbiddenException(
        'Suspended products cannot be archived by the seller.',
      );
    }

    const updated = await this.prisma.product.update({
      where: { id: product.id },
      data: { status: ProductStatus.ARCHIVED, isAvailable: false },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });

    return this.mapManagedProduct(updated);
  }

  async addProductImageForSeller(
    userId: string,
    productId: string,
    file: UploadedImageFile | undefined,
    altText?: string,
    isPrimary?: boolean,
  ) {
    const seller = await this.requireActiveIndependentSeller(userId);
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return this.attachImageToProduct(
      userId,
      product.id,
      file,
      altText,
      isPrimary,
    );
  }

  async removeProductImageForSeller(
    userId: string,
    productId: string,
    imageId: string,
  ) {
    const seller = await this.requireActiveIndependentSeller(userId);
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return this.detachImageFromProduct(userId, product.id, imageId);
  }

  async setPrimaryProductImageForSeller(
    userId: string,
    productId: string,
    imageId: string,
  ) {
    const seller = await this.requireActiveIndependentSeller(userId);
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: seller.id },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return this.markPrimaryImage(product.id, imageId);
  }

  // =========================================================================
  // PLATFORM ADMIN PRODUCT & CATEGORY MANAGEMENT
  // =========================================================================

  async listAdminProducts(query: AdminProductsQueryDto) {
    return this.queryManagedProducts(query);
  }

  async getAdminProduct(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }
    return this.mapManagedProduct(product);
  }

  async createPlatformProduct(adminUserId: string, dto: CreateProductDto) {
    const platformSeller = await this.getOrEnsurePlatformSeller(adminUserId);
    return this.createProductForSeller(
      platformSeller.id,
      dto,
      true,
      adminUserId,
    );
  }

  async updatePlatformProduct(productId: string, dto: UpdateProductDto) {
    const existing = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { seller: { select: { type: true } }, variants: true },
    });
    if (!existing) {
      throw new NotFoundException('Product not found.');
    }
    if (existing.seller.type !== SellerType.PLATFORM) {
      throw new ForbiddenException(
        'Marketplace seller products must be moderated rather than edited directly.',
      );
    }
    return this.updateProductRecord(existing, dto, true, existing.status);
  }

  async addProductImageForAdmin(
    adminUserId: string,
    productId: string,
    file: UploadedImageFile | undefined,
    altText?: string,
    isPrimary?: boolean,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { seller: { select: { type: true } } },
    });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.seller.type !== SellerType.PLATFORM) {
      throw new ForbiddenException(
        'Only platform-owned product images can be modified by admin.',
      );
    }
    return this.attachImageToProduct(
      adminUserId,
      product.id,
      file,
      altText,
      isPrimary,
    );
  }

  async removeProductImageForAdmin(
    adminUserId: string,
    productId: string,
    imageId: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { seller: { select: { type: true } } },
    });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.seller.type !== SellerType.PLATFORM) {
      throw new ForbiddenException(
        'Only platform-owned product images can be modified by admin.',
      );
    }
    return this.detachImageFromProduct(adminUserId, product.id, imageId);
  }

  async setPrimaryProductImageForAdmin(productId: string, imageId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { seller: { select: { type: true } } },
    });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.seller.type !== SellerType.PLATFORM) {
      throw new ForbiddenException(
        'Only platform-owned product images can be modified by admin.',
      );
    }
    return this.markPrimaryImage(product.id, imageId);
  }

  async approveProduct(adminUserId: string, productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, status: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: {
        status: ProductStatus.PUBLISHED,
        rejectionReason: null,
        reviewedById: adminUserId,
        reviewedAt: new Date(),
        publishedAt: new Date(),
      },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });

    return this.mapManagedProduct(updated);
  }

  async rejectProduct(
    adminUserId: string,
    productId: string,
    dto: RejectProductDto,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: {
        status: ProductStatus.REJECTED,
        rejectionReason: dto.rejectionReason.trim(),
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });

    return this.mapManagedProduct(updated);
  }

  async suspendProduct(
    adminUserId: string,
    productId: string,
    reason?: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: {
        status: ProductStatus.SUSPENDED,
        isAvailable: false,
        rejectionReason: reason?.trim() || 'Suspended by platform moderation.',
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });

    return this.mapManagedProduct(updated);
  }

  async archiveProductByAdmin(adminUserId: string, productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    const updated = await this.prisma.product.update({
      where: { id: productId },
      data: {
        status: ProductStatus.ARCHIVED,
        isAvailable: false,
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });

    return this.mapManagedProduct(updated);
  }

  // Categories (Admin)
  async listAdminCategories() {
    const categories = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        imageMedia: { select: { url: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    return categories.map(({ imageMedia, ...cat }) => ({
      ...cat,
      imageUrl: imageMedia?.url ?? null,
    }));
  }

  async createCategory(dto: CreateCategoryDto) {
    const slug = await this.generateUniqueCategorySlug(dto.slug || dto.name);
    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
        select: { id: true },
      });
      if (!parent) throw new BadRequestException('Parent category not found.');
    }

    const created = await this.prisma.category.create({
      data: {
        name: dto.name.trim(),
        slug,
        description: dto.description?.trim() || null,
        parentId: dto.parentId ?? null,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        imageMedia: { select: { url: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    const { imageMedia, ...rest } = created;
    return { ...rest, imageUrl: imageMedia?.url ?? null };
  }

  async updateCategory(categoryId: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Category not found.');
    if (dto.parentId === categoryId) {
      throw new BadRequestException('A category cannot be its own parent.');
    }

    const updated = await this.prisma.category.update({
      where: { id: categoryId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description ? dto.description.trim() : null }
          : {}),
        ...(dto.parentId !== undefined ? { parentId: dto.parentId } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        imageMedia: { select: { url: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    const { imageMedia, ...rest } = updated;
    return { ...rest, imageUrl: imageMedia?.url ?? null };
  }

  async uploadCategoryImage(
    uploaderUserId: string,
    categoryId: string,
    file: UploadedImageFile | undefined,
  ) {
    const existing = await this.prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true, imageMediaId: true },
    });
    if (!existing) throw new NotFoundException('Category not found.');

    const media = await this.mediaService.uploadImage(
      uploaderUserId,
      file,
      'categories',
      MediaVisibility.PUBLIC,
    );

    const updated = await this.prisma.category.update({
      where: { id: categoryId },
      data: { imageMediaId: media.id },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        imageMedia: { select: { url: true } },
        _count: { select: { products: true, children: true } },
      },
    });

    if (existing.imageMediaId) {
      await this.mediaService
        .deleteMedia(existing.imageMediaId, uploaderUserId)
        .catch(() => undefined);
    }

    const { imageMedia, ...rest } = updated;
    return { ...rest, imageUrl: imageMedia?.url ?? null };
  }

  async removeCategoryImage(userId: string, categoryId: string) {
    const existing = await this.prisma.category.findUnique({
      where: { id: categoryId },
      select: { id: true, imageMediaId: true },
    });
    if (!existing) throw new NotFoundException('Category not found.');

    const updated = await this.prisma.category.update({
      where: { id: categoryId },
      data: { imageMediaId: null },
      include: {
        parent: { select: { id: true, name: true, slug: true } },
        imageMedia: { select: { url: true } },
        _count: { select: { products: true, children: true } },
      },
    });

    if (existing.imageMediaId) {
      await this.mediaService
        .deleteMedia(existing.imageMediaId, userId)
        .catch(() => undefined);
    }

    const { imageMedia, ...rest } = updated;
    return { ...rest, imageUrl: imageMedia?.url ?? null };
  }

  async deleteCategory(categoryId: string) {
    const cat = await this.prisma.category.findUnique({
      where: { id: categoryId },
      include: { _count: { select: { products: true, children: true } } },
    });
    if (!cat) throw new NotFoundException('Category not found.');
    if (cat._count.products > 0) {
      throw new ConflictException(
        'Cannot delete a category that still contains products.',
      );
    }
    if (cat._count.children > 0) {
      throw new ConflictException(
        'Cannot delete a category that still has subcategories.',
      );
    }

    await this.prisma.category.delete({ where: { id: categoryId } });
    return { message: 'Category deleted.' };
  }

  // =========================================================================
  // INTERNAL HELPERS
  // =========================================================================

  private async requireActiveIndependentSeller(userId: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { ownerUserId: userId },
    });
    if (
      !seller ||
      seller.type !== SellerType.INDEPENDENT ||
      seller.status !== SellerStatus.ACTIVE
    ) {
      throw new ForbiddenException(
        'An approved and active Independent Seller store is required.',
      );
    }
    return seller;
  }

  private async getOrEnsurePlatformSeller(adminUserId: string) {
    const existing = await this.prisma.seller.findFirst({
      where: { type: SellerType.PLATFORM },
    });
    if (existing) {
      return existing;
    }

    return this.prisma.seller.create({
      data: {
        ownerUserId: adminUserId,
        type: SellerType.PLATFORM,
        status: SellerStatus.ACTIVE,
        storeName: 'TRENDY Official',
        slug: 'trendy-official',
        description:
          'Official TRENDY curated adult-wellness and luxury lingerie collection.',
        city: 'Kigali',
        district: 'Gasabo',
        approvedAt: new Date(),
      },
    });
  }

  private async createProductForSeller(
    sellerId: string,
    dto: CreateProductDto,
    isPlatformAdmin: boolean,
    adminUserId?: string,
  ) {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
      select: { id: true, isActive: true },
    });
    if (!category || !category.isActive) {
      throw new BadRequestException(
        'Selected category does not exist or is inactive.',
      );
    }

    const slug = await this.generateUniqueProductSlug(sellerId, dto.name);
    const hasVariants = Boolean(
      dto.hasVariants || (dto.variants && dto.variants.length > 0),
    );
    const variants = dto.variants ?? [];

    this.validateUniqueSkusInPayload(variants);

    const status =
      isPlatformAdmin && dto.publishImmediately
        ? ProductStatus.PUBLISHED
        : ProductStatus.DRAFT;

    const created = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sellerId,
          categoryId: dto.categoryId,
          name: dto.name.trim(),
          slug,
          shortDescription: dto.shortDescription?.trim() || null,
          description: dto.description.trim(),
          brand: dto.brand?.trim() || null,
          status,
          basePriceRwf: dto.basePriceRwf,
          compareAtPriceRwf: dto.compareAtPriceRwf ?? null,
          hasVariants,
          isAvailable: dto.isAvailable ?? true,
          isFeatured: isPlatformAdmin ? Boolean(dto.isFeatured) : false,
          seoTitle: dto.seoTitle?.trim() || null,
          seoDescription: dto.seoDescription?.trim() || null,
          ...(status === ProductStatus.PUBLISHED
            ? {
                publishedAt: new Date(),
                reviewedAt: new Date(),
                reviewedById: adminUserId ?? null,
              }
            : {}),
        },
      });

      if (variants.length > 0) {
        await tx.productVariant.createMany({
          data: variants.map((v, idx) => ({
            productId: product.id,
            sellerId,
            sku: v.sku.trim().toUpperCase(),
            title: v.title.trim(),
            size: v.size?.trim() || null,
            color: v.color?.trim() || null,
            attributes: v.attributes ?? Prisma.JsonNull,
            priceRwf: v.priceRwf,
            compareAtPriceRwf: v.compareAtPriceRwf ?? null,
            isActive: v.isActive ?? true,
            isAvailable: v.isAvailable ?? true,
            sortOrder: v.sortOrder ?? idx,
          })),
        });
      }

      return tx.product.findUniqueOrThrow({
        where: { id: product.id },
        include: MANAGEMENT_PRODUCT_INCLUDE,
      });
    });

    return this.mapManagedProduct(created);
  }

  private async updateProductRecord(
    existing: { id: string; sellerId: string; hasVariants: boolean },
    dto: UpdateProductDto,
    isPlatformAdmin: boolean,
    nextStatus: ProductStatus,
  ) {
    if (dto.categoryId) {
      const cat = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
        select: { id: true, isActive: true },
      });
      if (!cat || !cat.isActive) {
        throw new BadRequestException(
          'Selected category does not exist or is inactive.',
        );
      }
    }

    if (dto.variants) {
      this.validateUniqueSkusInPayload(dto.variants);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: existing.id },
        data: {
          ...(dto.categoryId !== undefined
            ? { categoryId: dto.categoryId }
            : {}),
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.shortDescription !== undefined
            ? {
                shortDescription: dto.shortDescription
                  ? dto.shortDescription.trim()
                  : null,
              }
            : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.brand !== undefined
            ? { brand: dto.brand ? dto.brand.trim() : null }
            : {}),
          ...(dto.basePriceRwf !== undefined
            ? { basePriceRwf: dto.basePriceRwf }
            : {}),
          ...(dto.compareAtPriceRwf !== undefined
            ? { compareAtPriceRwf: dto.compareAtPriceRwf }
            : {}),
          ...(dto.hasVariants !== undefined
            ? { hasVariants: dto.hasVariants }
            : {}),
          ...(dto.isAvailable !== undefined
            ? { isAvailable: dto.isAvailable }
            : {}),
          ...(isPlatformAdmin && dto.isFeatured !== undefined
            ? { isFeatured: dto.isFeatured }
            : {}),
          ...(dto.seoTitle !== undefined
            ? { seoTitle: dto.seoTitle ? dto.seoTitle.trim() : null }
            : {}),
          ...(dto.seoDescription !== undefined
            ? {
                seoDescription: dto.seoDescription
                  ? dto.seoDescription.trim()
                  : null,
              }
            : {}),
          status: nextStatus,
        },
      });

      if (dto.variants !== undefined) {
        await tx.productVariant.deleteMany({
          where: { productId: existing.id, sellerId: existing.sellerId },
        });
        if (dto.variants.length > 0) {
          await tx.productVariant.createMany({
            data: dto.variants.map((v, idx) => ({
              productId: existing.id,
              sellerId: existing.sellerId,
              sku: v.sku.trim().toUpperCase(),
              title: v.title.trim(),
              size: v.size?.trim() || null,
              color: v.color?.trim() || null,
              attributes: v.attributes ?? Prisma.JsonNull,
              priceRwf: v.priceRwf,
              compareAtPriceRwf: v.compareAtPriceRwf ?? null,
              isActive: v.isActive ?? true,
              isAvailable: v.isAvailable ?? true,
              sortOrder: v.sortOrder ?? idx,
            })),
          });
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id: existing.id },
        include: MANAGEMENT_PRODUCT_INCLUDE,
      });
    });

    return this.mapManagedProduct(updated);
  }

  private async queryManagedProducts(query: AdminProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.ProductWhereInput = {
      ...(query.sellerId ? { sellerId: query.sellerId } : {}),
      ...(query.sellerType ? { seller: { type: query.sellerType } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
              { brand: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: MANAGEMENT_PRODUCT_INCLUDE,
      }),
    ]);

    return {
      items: rows.map((row) => this.mapManagedProduct(row)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  private async attachImageToProduct(
    uploaderUserId: string,
    productId: string,
    file: UploadedImageFile | undefined,
    altText?: string,
    isPrimary?: boolean,
  ) {
    const existingCount = await this.prisma.productImage.count({
      where: { productId },
    });
    if (existingCount >= 8) {
      throw new BadRequestException('A product can have at most 8 images.');
    }

    const media = await this.mediaService.uploadImage(
      uploaderUserId,
      file,
      'products',
      MediaVisibility.PUBLIC,
    );

    const makePrimary = existingCount === 0 || Boolean(isPrimary);

    await this.prisma.$transaction(async (tx) => {
      if (makePrimary) {
        await tx.productImage.updateMany({
          where: { productId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      await tx.productImage.create({
        data: {
          productId,
          mediaId: media.id,
          altText: altText?.trim() || null,
          isPrimary: makePrimary,
          sortOrder: existingCount,
        },
      });
    });

    const updated = await this.prisma.product.findUniqueOrThrow({
      where: { id: productId },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });
    return this.mapManagedProduct(updated);
  }

  private async detachImageFromProduct(
    userId: string,
    productId: string,
    imageId: string,
  ) {
    const img = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!img) {
      throw new NotFoundException('Product image not found.');
    }

    await this.prisma.productImage.delete({ where: { id: img.id } });
    await this.mediaService.deleteMedia(img.mediaId, userId);

    if (img.isPrimary) {
      const next = await this.prisma.productImage.findFirst({
        where: { productId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
      if (next) {
        await this.prisma.productImage.update({
          where: { id: next.id },
          data: { isPrimary: true },
        });
      }
    }

    const updated = await this.prisma.product.findUniqueOrThrow({
      where: { id: productId },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });
    return this.mapManagedProduct(updated);
  }

  private async markPrimaryImage(productId: string, imageId: string) {
    const img = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!img) {
      throw new NotFoundException('Product image not found.');
    }

    await this.prisma.$transaction([
      this.prisma.productImage.updateMany({
        where: { productId, isPrimary: true },
        data: { isPrimary: false },
      }),
      this.prisma.productImage.update({
        where: { id: imageId },
        data: { isPrimary: true },
      }),
    ]);

    const updated = await this.prisma.product.findUniqueOrThrow({
      where: { id: productId },
      include: MANAGEMENT_PRODUCT_INCLUDE,
    });
    return this.mapManagedProduct(updated);
  }

  private validateUniqueSkusInPayload(variants: UpsertVariantDto[]) {
    const seen = new Set<string>();
    for (const v of variants) {
      const normalized = v.sku.trim().toUpperCase();
      if (seen.has(normalized)) {
        throw new BadRequestException(
          `Duplicate SKU "${normalized}" in variants list.`,
        );
      }
      seen.add(normalized);
    }
  }

  private async generateUniqueProductSlug(
    sellerId: string,
    name: string,
  ): Promise<string> {
    const base =
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 160) || 'product';

    let candidate = base;
    let suffix = 1;
    while (
      await this.prisma.product.findUnique({
        where: { sellerId_slug: { sellerId, slug: candidate } },
        select: { id: true },
      })
    ) {
      suffix += 1;
      candidate = `${base}-${suffix}`;
    }
    return candidate;
  }

  private async generateUniqueCategorySlug(raw: string): Promise<string> {
    const base =
      raw
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120) || 'category';

    let candidate = base;
    let suffix = 1;
    while (
      await this.prisma.category.findUnique({
        where: { slug: candidate },
        select: { id: true },
      })
    ) {
      suffix += 1;
      candidate = `${base}-${suffix}`;
    }
    return candidate;
  }

  private mapPublicProduct(
    p: Prisma.ProductGetPayload<{ select: typeof PUBLIC_PRODUCT_SELECT }>,
  ) {
    const primaryImage = p.images[0]?.media.url ?? null;
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      shortDescription: p.shortDescription,
      description: p.description,
      brand: p.brand,
      basePriceRwf: p.basePriceRwf,
      compareAtPriceRwf: p.compareAtPriceRwf,
      hasVariants: p.hasVariants,
      isFeatured: p.isFeatured,
      isAvailable: p.isAvailable,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      publishedAt: p.publishedAt,
      primaryImageUrl: primaryImage,
      category: p.category,
      seller: p.seller,
      images: p.images.map((img) => ({
        id: img.id,
        url: img.media.url,
        altText: img.altText,
        isPrimary: img.isPrimary,
        sortOrder: img.sortOrder,
      })),
      variants: p.variants,
    };
  }

  private mapManagedProduct(
    p: Prisma.ProductGetPayload<{ include: typeof MANAGEMENT_PRODUCT_INCLUDE }>,
  ) {
    return {
      ...p,
      primaryImageUrl: p.images[0]?.media.url ?? null,
      images: p.images.map((img) => ({
        id: img.id,
        mediaId: img.mediaId,
        url: img.media.url,
        altText: img.altText,
        isPrimary: img.isPrimary,
        sortOrder: img.sortOrder,
      })),
    };
  }
}
