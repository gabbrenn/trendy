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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { JwtPayload } from '../auth/interfaces/auth.types';
import { ResponseMessage } from '../common/http/response.interceptor';
import type { UploadedImageFile } from '../media/media.service';
import { AccountService } from './account.service';
import {
  AddWishlistItemDto,
  ChangePasswordDto,
  CreateAddressDto,
  UpdateAddressDto,
  UpdatePreferencesDto,
  UpdateProfileDto,
} from './dto/account.dto';

@Controller('account')
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Get('dashboard')
  @ResponseMessage('Account dashboard retrieved')
  getDashboard(@CurrentUser() user: JwtPayload) {
    return this.accountService.getDashboard(user.sub);
  }

  @Get('profile')
  @ResponseMessage('Profile retrieved')
  getProfile(@CurrentUser() user: JwtPayload) {
    return this.accountService.getProfile(user.sub);
  }

  @Patch('profile')
  @ResponseMessage('Profile updated')
  updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.accountService.updateProfile(user.sub, dto);
  }

  @Post('profile/avatar')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Profile photo updated')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadAvatar(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadedImageFile | undefined,
  ) {
    return this.accountService.uploadAvatar(user.sub, file);
  }

  @Delete('profile/avatar')
  @ResponseMessage('Profile photo removed')
  removeAvatar(@CurrentUser() user: JwtPayload) {
    return this.accountService.removeAvatar(user.sub);
  }

  @Get('addresses')
  @ResponseMessage('Delivery addresses retrieved')
  listAddresses(@CurrentUser() user: JwtPayload) {
    return this.accountService.listAddresses(user.sub);
  }

  @Post('addresses')
  @ResponseMessage('Delivery address added')
  createAddress(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateAddressDto,
  ) {
    return this.accountService.createAddress(user.sub, dto);
  }

  @Patch('addresses/:addressId')
  @ResponseMessage('Delivery address updated')
  updateAddress(
    @CurrentUser() user: JwtPayload,
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.accountService.updateAddress(user.sub, addressId, dto);
  }

  @Patch('addresses/:addressId/default')
  @ResponseMessage('Default delivery address updated')
  setDefaultAddress(
    @CurrentUser() user: JwtPayload,
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
  ) {
    return this.accountService.setDefaultAddress(user.sub, addressId);
  }

  @Delete('addresses/:addressId')
  deleteAddress(
    @CurrentUser() user: JwtPayload,
    @Param('addressId', new ParseUUIDPipe()) addressId: string,
  ) {
    return this.accountService.deleteAddress(user.sub, addressId);
  }

  @Get('preferences')
  @ResponseMessage('Account preferences retrieved')
  getPreferences(@CurrentUser() user: JwtPayload) {
    return this.accountService.getPreferences(user.sub);
  }

  @Patch('preferences')
  @ResponseMessage('Account preferences updated')
  updatePreferences(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdatePreferencesDto,
  ) {
    return this.accountService.updatePreferences(user.sub, dto);
  }

  @Get('wishlist')
  @ResponseMessage('Wishlist retrieved')
  getWishlist(@CurrentUser() user: JwtPayload) {
    return this.accountService.getWishlist(user.sub);
  }

  @Post('wishlist')
  @ResponseMessage('Product saved to wishlist')
  addToWishlist(
    @CurrentUser() user: JwtPayload,
    @Body() dto: AddWishlistItemDto,
  ) {
    return this.accountService.addToWishlist(user.sub, dto);
  }

  @Delete('wishlist/:productId')
  removeFromWishlist(
    @CurrentUser() user: JwtPayload,
    @Param('productId') productId: string,
  ) {
    return this.accountService.removeFromWishlist(user.sub, productId);
  }

  @Get('security/sessions')
  @ResponseMessage('Active sessions retrieved')
  listActiveSessions(@CurrentUser() user: JwtPayload) {
    return this.accountService.listActiveSessions(user.sub, user.sessionId);
  }

  @Delete('security/sessions/:sessionId')
  revokeSession(
    @CurrentUser() user: JwtPayload,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ) {
    return this.accountService.revokeSession(
      user.sub,
      sessionId,
      user.sessionId,
    );
  }

  @Post('security/sessions/revoke-others')
  @HttpCode(HttpStatus.OK)
  revokeOtherSessions(@CurrentUser() user: JwtPayload) {
    return this.accountService.revokeOtherSessions(user.sub, user.sessionId);
  }

  @Post('security/change-password')
  @HttpCode(HttpStatus.OK)
  changePassword(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.accountService.changePassword(user.sub, user.sessionId, dto);
  }
}
