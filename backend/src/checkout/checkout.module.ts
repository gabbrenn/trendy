import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CartModule } from '../cart/cart.module';
import { PrismaModule } from '../prisma/prisma.module';
import {
  AdminOrdersController,
  CheckoutController,
  OrdersController,
} from './checkout.controller';
import { CheckoutService } from './checkout.service';

@Module({
  imports: [PrismaModule, AuthModule, CartModule],
  controllers: [CheckoutController, OrdersController, AdminOrdersController],
  providers: [CheckoutService],
  exports: [CheckoutService],
})
export class CheckoutModule {}
