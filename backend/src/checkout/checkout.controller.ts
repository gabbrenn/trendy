import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/interfaces/auth.types';
import { ResponseMessage } from '../common/http/response.interceptor';
import { CheckoutService } from './checkout.service';
import {
  CreateGuestOrderDto,
  CreateOrderDto,
  GuestPreviewCheckoutDto,
  ListOrdersQueryDto,
} from './dto/checkout.dto';

@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Checkout summary calculated')
  previewAuthenticated(@CurrentUser() user: JwtPayload) {
    return this.checkoutService.previewAuthenticatedCheckout(user.sub);
  }

  @Post('preview/guest')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Guest checkout summary calculated')
  previewGuest(@Body() dto: GuestPreviewCheckoutDto) {
    return this.checkoutService.previewGuestCheckout(dto.items);
  }

  @Post('orders')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ResponseMessage('Order created and awaiting payment')
  createOrder(@CurrentUser() user: JwtPayload, @Body() dto: CreateOrderDto) {
    return this.checkoutService.createAuthenticatedOrder(user.sub, dto);
  }

  @Post('orders/guest')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ResponseMessage('Guest order created and awaiting payment')
  createGuestOrder(@Body() dto: CreateGuestOrderDto) {
    return this.checkoutService.createGuestOrder(dto);
  }
}

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get()
  @ResponseMessage('Orders retrieved')
  listMyOrders(
    @CurrentUser() user: JwtPayload,
    @Query() query: ListOrdersQueryDto,
  ) {
    return this.checkoutService.listCustomerOrders(user.sub, query);
  }

  @Get(':orderId')
  @ResponseMessage('Order details retrieved')
  getMyOrder(
    @CurrentUser() user: JwtPayload,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return this.checkoutService.getCustomerOrder(user.sub, orderId);
  }
}

@Controller('admin/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class AdminOrdersController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Get()
  @ResponseMessage('Platform orders retrieved')
  listAll(@Query() query: ListOrdersQueryDto) {
    return this.checkoutService.listAdminOrders(query);
  }
}
