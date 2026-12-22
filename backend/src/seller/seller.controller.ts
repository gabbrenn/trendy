import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/interfaces/auth.types';
import { ResponseMessage } from '../common/http/response.interceptor';
import {
  RejectSellerApplicationDto,
  ReviewSellerApplicationsQueryDto,
  SubmitSellerApplicationDto,
} from './dto/seller.dto';
import { SellerService } from './seller.service';

@Controller('seller-onboarding')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SellerOnboardingController {
  constructor(private readonly sellerService: SellerService) {}

  @Get('me')
  @ResponseMessage('Seller onboarding status retrieved')
  getMyOnboardingStatus(@CurrentUser() user: JwtPayload) {
    return this.sellerService.getMyOnboardingStatus(user.sub);
  }

  @Post('apply')
  @Roles(UserRole.CUSTOMER)
  @ResponseMessage('Seller application submitted')
  submitApplication(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SubmitSellerApplicationDto,
  ) {
    return this.sellerService.submitApplication(user.sub, dto);
  }

  @Patch(':applicationId/resubmit')
  @Roles(UserRole.CUSTOMER)
  @ResponseMessage('Seller application resubmitted')
  resubmitApplication(
    @CurrentUser() user: JwtPayload,
    @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @Body() dto: SubmitSellerApplicationDto,
  ) {
    return this.sellerService.resubmitApplication(user.sub, applicationId, dto);
  }
}

@Controller('seller')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INDEPENDENT_SELLER)
export class SellerDashboardController {
  constructor(private readonly sellerService: SellerService) {}

  @Get('dashboard')
  @ResponseMessage('Seller dashboard retrieved')
  getDashboard(@CurrentUser() user: JwtPayload) {
    return this.sellerService.getSellerDashboard(user.sub);
  }
}

@Controller('admin/seller-applications')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class AdminSellerApplicationsController {
  constructor(private readonly sellerService: SellerService) {}

  @Get()
  @ResponseMessage('Seller applications retrieved')
  listApplications(@Query() query: ReviewSellerApplicationsQueryDto) {
    return this.sellerService.listApplicationsForAdmin(query);
  }

  @Get(':applicationId')
  @ResponseMessage('Seller application details retrieved')
  getApplication(
    @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
  ) {
    return this.sellerService.getApplicationForAdmin(applicationId);
  }

  @Post(':applicationId/approve')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Seller application approved')
  approveApplication(
    @CurrentUser() user: JwtPayload,
    @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
  ) {
    return this.sellerService.approveApplication(user.sub, applicationId);
  }

  @Post(':applicationId/reject')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Seller application rejected')
  rejectApplication(
    @CurrentUser() user: JwtPayload,
    @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @Body() dto: RejectSellerApplicationDto,
  ) {
    return this.sellerService.rejectApplication(user.sub, applicationId, dto);
  }
}
