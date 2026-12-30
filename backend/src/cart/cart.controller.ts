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
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { JwtPayload } from '../auth/interfaces/auth.types';
import { ResponseMessage } from '../common/http/response.interceptor';
import { CartService } from './cart.service';
import {
  AddCartItemDto,
  MergeCartDto,
  UpdateCartItemDto,
  ValidateCartDto,
} from './dto/cart.dto';

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Guest cart validated')
  validateGuestCart(@Body() dto: ValidateCartDto) {
    return this.cartService.validateGuestCart(dto.items);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Cart retrieved')
  getCart(@CurrentUser() user: JwtPayload) {
    return this.cartService.getUserCart(user.sub);
  }

  @Post('items')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Item added to cart')
  addItem(@CurrentUser() user: JwtPayload, @Body() dto: AddCartItemDto) {
    return this.cartService.addItem(user.sub, dto);
  }

  @Patch('items/:itemId')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Cart item updated')
  updateItem(
    @CurrentUser() user: JwtPayload,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return this.cartService.updateItemQuantity(user.sub, itemId, dto);
  }

  @Delete('items/:itemId')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Item removed from cart')
  removeItem(
    @CurrentUser() user: JwtPayload,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ) {
    return this.cartService.removeItem(user.sub, itemId);
  }

  @Delete()
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Cart cleared')
  clearCart(@CurrentUser() user: JwtPayload) {
    return this.cartService.clearCart(user.sub);
  }

  @Post('merge')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Guest cart merged')
  mergeCart(@CurrentUser() user: JwtPayload, @Body() dto: MergeCartDto) {
    return this.cartService.mergeGuestCart(user.sub, dto);
  }
}
