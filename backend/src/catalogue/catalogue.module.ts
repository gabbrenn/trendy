import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import {
  AdminCatalogueController,
  PublicCatalogueController,
  SellerProductsController,
} from './catalogue.controller';
import { CatalogueService } from './catalogue.service';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [
    PublicCatalogueController,
    SellerProductsController,
    AdminCatalogueController,
  ],
  providers: [CatalogueService],
  exports: [CatalogueService],
})
export class CatalogueModule {}
