import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { MessageReportStatus, UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { createReadStream } from 'fs';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/interfaces/auth.types';
import { ResponseMessage } from '../common/http/response.interceptor';
import type { UploadedImageFile } from '../media/media.service';
import {
  ArchiveConversationDto,
  BlockParticipantDto,
  ListConversationsQueryDto,
  ListMessagesQueryDto,
  ReportMessageDto,
  ReviewReportDto,
  SendMessageDto,
} from '../messaging/dto/messaging.dto';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  RedeemGuestRecoveryDto,
  RequestGuestRecoveryDto,
  StartGuestConversationDto,
  StartMarketplaceConversationDto,
} from './dto/marketplace-messaging.dto';
import { MarketplaceMessagingService } from './marketplace-messaging.service';

@Controller('messages')
export class CustomerMarketplaceMessagesController {
  constructor(
    private readonly service: MarketplaceMessagingService,
    private readonly messagingService: MessagingService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('marketplace/start')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Conversation ready')
  startConversation(
    @CurrentUser() user: JwtPayload,
    @Body() dto: StartMarketplaceConversationDto,
  ) {
    return this.service.startCustomerConversation(user.sub, dto);
  }

  @Get('marketplace')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Conversations retrieved')
  listConversations(
    @CurrentUser() user: JwtPayload,
    @Query() query: ListConversationsQueryDto,
  ) {
    return this.service.listCustomerConversations(user.sub, query);
  }

  @Get('marketplace/unread-count')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Unread count retrieved')
  async unreadCount(@CurrentUser() user: JwtPayload) {
    const unreadCount = await this.messagingService.getUnreadCountForUser(
      user.sub,
      'BUYER',
    );
    return { unreadCount };
  }

  @Post('marketplace/claim-guest')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Guest conversations checked')
  claimGuest(@CurrentUser() user: JwtPayload) {
    return this.service.claimGuestConversations(user.sub);
  }

  @Get('conversations/:conversationId')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Conversation retrieved')
  getConversation(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ) {
    return this.service.getCustomerConversation(user.sub, conversationId);
  }

  @Get('conversations/:conversationId/messages')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Messages retrieved')
  getMessages(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.service.getCustomerMessages(user.sub, conversationId, query);
  }

  @Post('conversations/:conversationId/messages')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ResponseMessage('Message sent')
  sendMessage(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.service.sendCustomerMessage(user.sub, conversationId, dto);
  }

  @Post('conversations/:conversationId/read')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Conversation marked as read')
  markRead(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ) {
    return this.service.markCustomerRead(user.sub, conversationId);
  }

  @Patch('conversations/:conversationId/archive')
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Conversation archive status updated')
  archive(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: ArchiveConversationDto,
  ) {
    return this.service.archiveCustomerConversation(
      user.sub,
      conversationId,
      dto.archived,
    );
  }

  @Post('conversations/:conversationId/block')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Participant blocked')
  block(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: BlockParticipantDto,
  ) {
    return this.service.blockAsParticipant(
      user.sub,
      conversationId,
      dto.reason,
    );
  }

  @Post('conversations/:conversationId/report')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Report submitted')
  report(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: ReportMessageDto,
  ) {
    return this.service.reportAsParticipant(user.sub, conversationId, dto);
  }

  @Post('conversations/:conversationId/attachments')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ResponseMessage('Attachment uploaded')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  uploadAttachment(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @UploadedFile() file: UploadedImageFile | undefined,
  ) {
    return this.service.uploadAttachmentForUser(
      user.sub,
      user.role,
      conversationId,
      file,
    );
  }

  @Get('conversations/:conversationId/attachments/:attachmentId')
  async serveAttachment(
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Param('attachmentId', new ParseUUIDPipe()) attachmentId: string,
    @Headers('authorization') authHeader: string | undefined,
    @Headers('x-guest-token') guestTokenHeader: string | undefined,
    @Query('guestToken') guestTokenQuery: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile | void> {
    let userId: string | undefined;
    let userRole: UserRole | undefined;

    if (authHeader?.startsWith('Bearer ')) {
      const secret = this.config.get<string>('JWT_ACCESS_SECRET');
      if (secret) {
        try {
          const payload = await this.jwtService.verifyAsync<JwtPayload>(
            authHeader.slice(7),
            { secret },
          );
          const session = await this.prisma.session.findUnique({
            where: { id: payload.sessionId },
            select: { userId: true, revokedAt: true, expiresAt: true },
          });
          if (
            session &&
            session.userId === payload.sub &&
            !session.revokedAt &&
            session.expiresAt > new Date()
          ) {
            userId = payload.sub;
            userRole = payload.role;
          }
        } catch {
          // Handled by service authorization check
        }
      }
    }

    const { media, filePath, externalUrl } =
      await this.service.serveAttachmentForActor(conversationId, attachmentId, {
        userId,
        userRole,
        guestToken: guestTokenHeader ?? guestTokenQuery,
      });

    if (externalUrl) {
      res.redirect(externalUrl);
      return;
    }

    res.set({
      'Content-Type': media.mimeType,
      'Cache-Control': 'private, max-age=3600',
    });
    return new StreamableFile(createReadStream(filePath!));
  }
}

@Controller('messages/guest')
export class GuestMarketplaceMessagesController {
  constructor(private readonly service: MarketplaceMessagingService) {}

  @Post('start')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ResponseMessage('Guest conversation started')
  startGuest(@Body() dto: StartGuestConversationDto) {
    return this.service.startGuestConversation(dto);
  }

  @Post('recover')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ResponseMessage('Recovery link sent if matching conversations exist')
  recover(@Body() dto: RequestGuestRecoveryDto) {
    return this.service.requestGuestRecovery(dto.email);
  }

  @Post('recover/redeem')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ResponseMessage('Guest conversations recovered')
  redeem(@Body() dto: RedeemGuestRecoveryDto) {
    return this.service.redeemGuestRecovery(dto.token);
  }

  @Get('conversation')
  @ResponseMessage('Guest conversation retrieved')
  getConversation(@Headers('x-guest-token') guestToken: string) {
    return this.service.getGuestConversation(guestToken);
  }

  @Get('conversation/messages')
  @ResponseMessage('Guest messages retrieved')
  getMessages(
    @Headers('x-guest-token') guestToken: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.service.getGuestMessages(guestToken, query);
  }

  @Post('conversation/messages')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ResponseMessage('Message sent')
  sendMessage(
    @Headers('x-guest-token') guestToken: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.service.sendGuestMessage(guestToken, dto);
  }

  @Post('conversation/read')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Conversation marked as read')
  markRead(@Headers('x-guest-token') guestToken: string) {
    return this.service.markGuestRead(guestToken);
  }

  @Post('conversation/report')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Report submitted')
  report(
    @Headers('x-guest-token') guestToken: string,
    @Body() dto: ReportMessageDto,
  ) {
    return this.service.reportGuestMessage(guestToken, dto);
  }
}

@Controller('seller/messages')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INDEPENDENT_SELLER)
export class SellerMessagesController {
  constructor(
    private readonly service: MarketplaceMessagingService,
    private readonly messagingService: MessagingService,
  ) {}

  @Get()
  @ResponseMessage('Seller conversations retrieved')
  list(
    @CurrentUser() user: JwtPayload,
    @Query() query: ListConversationsQueryDto,
  ) {
    return this.service.listSellerConversations(user.sub, query);
  }

  @Get('unread-count')
  @ResponseMessage('Unread count retrieved')
  async unreadCount(@CurrentUser() user: JwtPayload) {
    const unreadCount = await this.messagingService.getUnreadCountForUser(
      user.sub,
      'SELLER',
    );
    return { unreadCount };
  }

  @Get(':conversationId')
  @ResponseMessage('Seller conversation retrieved')
  getOne(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ) {
    return this.service.getSellerConversation(user.sub, conversationId);
  }

  @Get(':conversationId/messages')
  @ResponseMessage('Messages retrieved')
  getMessages(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.service.getSellerMessages(user.sub, conversationId, query);
  }

  @Post(':conversationId/messages')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ResponseMessage('Reply sent')
  reply(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.service.sendSellerMessage(user.sub, conversationId, dto);
  }

  @Post(':conversationId/read')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Conversation marked as read')
  markRead(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ) {
    return this.service.markSellerRead(user.sub, conversationId);
  }

  @Patch(':conversationId/archive')
  @ResponseMessage('Conversation archive status updated')
  archive(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: ArchiveConversationDto,
  ) {
    return this.service.archiveSellerConversation(
      user.sub,
      conversationId,
      dto.archived,
    );
  }

  @Post(':conversationId/block')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Participant blocked')
  block(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: BlockParticipantDto,
  ) {
    return this.service.blockAsParticipant(
      user.sub,
      conversationId,
      dto.reason,
    );
  }

  @Post(':conversationId/report')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Report submitted')
  report(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: ReportMessageDto,
  ) {
    return this.service.reportAsParticipant(user.sub, conversationId, dto);
  }
}

@Controller('admin/messages')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class AdminMessagesController {
  constructor(private readonly service: MarketplaceMessagingService) {}

  @Get()
  @ResponseMessage('Platform inquiries retrieved')
  list(
    @CurrentUser() user: JwtPayload,
    @Query() query: ListConversationsQueryDto,
  ) {
    return this.service.listAdminPlatformConversations(user.sub, query);
  }

  @Get('reports')
  @ResponseMessage('Message reports retrieved')
  listReports(@Query('status') status?: MessageReportStatus) {
    return this.service.listReports(status);
  }

  @Post('reports/:reportId/review')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Report reviewed')
  reviewReport(
    @CurrentUser() user: JwtPayload,
    @Param('reportId', new ParseUUIDPipe()) reportId: string,
    @Body() dto: ReviewReportDto,
  ) {
    return this.service.reviewReport(user.sub, reportId, dto);
  }

  @Get(':conversationId')
  @ResponseMessage('Conversation retrieved')
  getOne(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ) {
    return this.service.getAdminConversation(user.sub, conversationId);
  }

  @Get(':conversationId/messages')
  @ResponseMessage('Messages retrieved')
  getMessages(
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.service.getAdminMessages(conversationId, query);
  }

  @Post(':conversationId/messages')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ResponseMessage('Reply sent')
  reply(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.service.sendAdminMessage(user.sub, conversationId, dto);
  }

  @Post(':conversationId/read')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Conversation marked as read')
  markRead(
    @CurrentUser() user: JwtPayload,
    @Param('conversationId', new ParseUUIDPipe()) conversationId: string,
  ) {
    return this.service.markAdminRead(user.sub, conversationId);
  }
}

@Controller('stores')
export class PublicStoreController {
  constructor(private readonly service: MarketplaceMessagingService) {}

  @Get(':slug')
  @ResponseMessage('Store profile retrieved')
  getStore(@Param('slug') slug: string) {
    return this.service.getPublicStoreProfile(slug);
  }
}
