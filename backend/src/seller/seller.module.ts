import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import {
  AdminSellerApplicationsController,
  SellerDashboardController,
  SellerOnboardingController,
} from './seller.controller';
import { SellerService } from './seller.service';

@Module({
  imports: [AuthModule],
  controllers: [
    SellerOnboardingController,
    SellerDashboardController,
    AdminSellerApplicationsController,
  ],
  providers: [SellerService],
  exports: [SellerService],
})
export class SellerModule {}
