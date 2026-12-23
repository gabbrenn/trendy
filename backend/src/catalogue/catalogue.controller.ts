import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/interfaces/auth.types';
import { ResponseMessage } from '../common/http/response.interceptor';
import type { UploadedImageFile } from '../media/media.service';
import { CatalogueService } from './catalogue.service';
import {
  AdminProductsQueryDto,
  CreateCategoryDto,
  CreateProductDto,
  PublicProductsQueryDto,
  RejectProductDto,
  SellerProductsQueryDto,
  UpdateCategoryDto,
  UpdateProductDto,
} from './dto/catalogue.dto';

@Controller('catalogue')
export class PublicCatalogueController {
  constructor(private readonly catalogueService: CatalogueService) {}

  @Get('categories')
  @ResponseMessage('Categories retrieved')
  listCategories() {
    return this.catalogueService.listPublicCategories();
  }

  @Get('products')
  @ResponseMessage('Products retrieved')
  listProducts(@Query() query: PublicProductsQueryDto) {
    return this.catalogueService.listPublicProducts(query);
  }

  @Get('products/:slugOrId')
  @ResponseMessage('Product details retrieved')
  getProduct(@Param('slugOrId') slugOrId: string) {
    return this.catalogueService.getPublicProduct(slugOrId);
  }
}

@Controller('seller/products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INDEPENDENT_SELLER)
export class SellerProductsController {
  constructor(private readonly catalogueService: CatalogueService) {}

  @Get()
  @ResponseMessage('Seller products retrieved')
  list(
    @CurrentUser() user: JwtPayload,
    @Query() query: SellerProductsQueryDto,
  ) {
    return this.catalogueService.listSellerProducts(user.sub, query);
  }

  @Get(':productId')
  @ResponseMessage('Seller product retrieved')
  getOne(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
  ) {
    return this.catalogueService.getSellerProduct(user.sub, productId);
  }

  @Post()
  @ResponseMessage('Product draft created')
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateProductDto) {
    return this.catalogueService.createSellerProduct(user.sub, dto);
  }

  @Patch(':productId')
  @ResponseMessage('Product updated')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.catalogueService.updateSellerProduct(user.sub, productId, dto);
  }

  @Post(':productId/submit')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product submitted for review')
  submit(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
  ) {
    return this.catalogueService.submitProductForReview(user.sub, productId);
  }

  @Post(':productId/archive')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product archived')
  archive(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
  ) {
    return this.catalogueService.archiveSellerProduct(user.sub, productId);
  }

  @Post(':productId/images')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product image uploaded')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  uploadImage(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @UploadedFile() file: UploadedImageFile | undefined,
    @Body('altText') altText?: string,
    @Body('isPrimary') isPrimary?: string,
  ) {
    return this.catalogueService.addProductImageForSeller(
      user.sub,
      productId,
      file,
      altText,
      isPrimary === 'true',
    );
  }

  @Patch(':productId/images/:imageId/primary')
  @ResponseMessage('Primary image updated')
  setPrimaryImage(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
  ) {
    return this.catalogueService.setPrimaryProductImageForSeller(
      user.sub,
      productId,
      imageId,
    );
  }

  @Delete(':productId/images/:imageId')
  removeImage(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
  ) {
    return this.catalogueService.removeProductImageForSeller(
      user.sub,
      productId,
      imageId,
    );
  }
}

@Controller('admin/catalogue')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class AdminCatalogueController {
  constructor(private readonly catalogueService: CatalogueService) {}

  @Get('products')
  @ResponseMessage('Marketplace products retrieved')
  listProducts(@Query() query: AdminProductsQueryDto) {
    return this.catalogueService.listAdminProducts(query);
  }

  @Get('products/:productId')
  @ResponseMessage('Product details retrieved')
  getProduct(@Param('productId', new ParseUUIDPipe()) productId: string) {
    return this.catalogueService.getAdminProduct(productId);
  }

  @Post('products')
  @ResponseMessage('Platform product created')
  createPlatformProduct(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateProductDto,
  ) {
    return this.catalogueService.createPlatformProduct(user.sub, dto);
  }

  @Patch('products/:productId')
  @ResponseMessage('Platform product updated')
  updatePlatformProduct(
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.catalogueService.updatePlatformProduct(productId, dto);
  }

  @Post('products/:productId/images')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product image uploaded')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  uploadImage(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @UploadedFile() file: UploadedImageFile | undefined,
    @Body('altText') altText?: string,
    @Body('isPrimary') isPrimary?: string,
  ) {
    return this.catalogueService.addProductImageForAdmin(
      user.sub,
      productId,
      file,
      altText,
      isPrimary === 'true',
    );
  }

  @Patch('products/:productId/images/:imageId/primary')
  @ResponseMessage('Primary image updated')
  setPrimaryImage(
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
  ) {
    return this.catalogueService.setPrimaryProductImageForAdmin(
      productId,
      imageId,
    );
  }

  @Delete('products/:productId/images/:imageId')
  removeImage(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('imageId', new ParseUUIDPipe()) imageId: string,
  ) {
    return this.catalogueService.removeProductImageForAdmin(
      user.sub,
      productId,
      imageId,
    );
  }

  @Post('products/:productId/approve')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product approved and published')
  approveProduct(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
  ) {
    return this.catalogueService.approveProduct(user.sub, productId);
  }

  @Post('products/:productId/reject')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product rejected')
  rejectProduct(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body() dto: RejectProductDto,
  ) {
    return this.catalogueService.rejectProduct(user.sub, productId, dto);
  }

  @Post('products/:productId/suspend')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product suspended')
  suspendProduct(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Body('reason') reason?: string,
  ) {
    return this.catalogueService.suspendProduct(user.sub, productId, reason);
  }

  @Post('products/:productId/archive')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Product archived')
  archiveProduct(
    @CurrentUser() user: JwtPayload,
    @Param('productId', new ParseUUIDPipe()) productId: string,
  ) {
    return this.catalogueService.archiveProductByAdmin(user.sub, productId);
  }

  @Get('categories')
  @ResponseMessage('Categories retrieved')
  listCategories() {
    return this.catalogueService.listAdminCategories();
  }

  @Post('categories')
  @ResponseMessage('Category created')
  createCategory(@Body() dto: CreateCategoryDto) {
    return this.catalogueService.createCategory(dto);
  }

  @Patch('categories/:categoryId')
  @ResponseMessage('Category updated')
  updateCategory(
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.catalogueService.updateCategory(categoryId, dto);
  }

  @Delete('categories/:categoryId')
  deleteCategory(@Param('categoryId', new ParseUUIDPipe()) categoryId: string) {
    return this.catalogueService.deleteCategory(categoryId);
  }

  @Post('categories/:categoryId/image')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Category image uploaded')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  uploadCategoryImage(
    @CurrentUser() user: JwtPayload,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
    @UploadedFile() file: UploadedImageFile | undefined,
  ) {
    return this.catalogueService.uploadCategoryImage(
      user.sub,
      categoryId,
      file,
    );
  }

  @Delete('categories/:categoryId/image')
  @ResponseMessage('Category image removed')
  removeCategoryImage(
    @CurrentUser() user: JwtPayload,
    @Param('categoryId', new ParseUUIDPipe()) categoryId: string,
  ) {
    return this.catalogueService.removeCategoryImage(user.sub, categoryId);
  }
}
