import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ResponseMessage } from '../common/http/response.interceptor';
import { AdminService } from './admin.service';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ResponseMessage('Admin dashboard summary retrieved')
  getDashboardSummary() {
    return this.adminService.getDashboardSummary();
  }

  @Get('customers')
  @ResponseMessage('Customer accounts retrieved')
  listCustomers(@Query() query: AdminUsersQueryDto) {
    return this.adminService.listCustomers(query);
  }

  @Get('sellers')
  @ResponseMessage('Independent seller accounts retrieved')
  listSellers(@Query() query: AdminUsersQueryDto) {
    return this.adminService.listSellers(query);
  }

  @Get('users/:userId')
  @ResponseMessage('User account details retrieved')
  getUserDetails(@Param('userId', new ParseUUIDPipe()) userId: string) {
    return this.adminService.getUserDetails(userId);
  }
}
