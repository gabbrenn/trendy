import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConversationContext,
  MessageReportStatus,
  Prisma,
  ProductStatus,
  SellerStatus,
  SellerType,
  UserRole,
} from '@prisma/client';
import { buildGuestRecoveryEmailTemplate } from '../mail/email-templates';
import { EmailService } from '../mail/mail.service';
import type { UploadedImageFile } from '../media/media.service';
import type {
  ListConversationsQueryDto,
  ListMessagesQueryDto,
  ReportMessageDto,
  ReviewReportDto,
  SendMessageDto,
} from '../messaging/dto/messaging.dto';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  StartGuestConversationDto,
  StartMarketplaceConversationDto,
} from './dto/marketplace-messaging.dto';

const GUEST_TOKEN_TTL_DAYS = 30;
const GUEST_RECOVERY_TTL_HOURS = 2;

@Injectable()
export class MarketplaceMessagingService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messagingService: MessagingService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.messagingService.registerAccessResolver(
      ConversationContext.MARKETPLACE,
      async (conversationId, actor) => {
        if (actor.userRole !== UserRole.PLATFORM_ADMIN) {
          return false;
        }
        const conv = await this.prisma.conversation.findUnique({
          where: { id: conversationId },
          select: {
            marketplaceContext: { select: { isPlatformInquiry: true } },
            reports: {
              where: { status: MessageReportStatus.OPEN },
              select: { id: true },
              take: 1,
            },
          },
        });
        return Boolean(
          conv?.marketplaceContext?.isPlatformInquiry ||
          (conv?.reports && conv.reports.length > 0),
        );
      },
    );
  }

  // =========================================================================
  // CUSTOMER / BUYER FLOWS
  // =========================================================================

  async startCustomerConversation(
    userId: string,
    dto: StartMarketplaceConversationDto,
  ) {
    const { seller, product } = await this.resolveMarketplaceTarget(
      dto.productId,
      dto.sellerId,
    );

    if (seller.ownerUserId === userId) {
      throw new BadRequestException(
        'You cannot start a conversation with yourself.',
      );
    }

    const isPlatformInquiry = seller.type === SellerType.PLATFORM;
    const contextKey = `marketplace:user:${userId}:seller:${seller.id}:product:${product?.id ?? 'general'}`;

    const { conversation } =
      await this.messagingService.createOrGetConversation({
        context: ConversationContext.MARKETPLACE,
        contextKey,
        participants: [
          { userId, participantRole: 'BUYER' },
          {
            userId: seller.ownerUserId,
            participantRole: isPlatformInquiry ? 'ADMIN' : 'SELLER',
          },
        ],
      });

    await this.prisma.marketplaceConversationContext.upsert({
      where: { conversationId: conversation.id },
      create: {
        conversationId: conversation.id,
        sellerId: seller.id,
        productId: product?.id ?? null,
        isPlatformInquiry,
      },
      update: {},
    });

    const buyerParticipant = conversation.participants.find(
      (p) => p.userId === userId,
    );
    if (!buyerParticipant) {
      throw new ForbiddenException('Failed to initialize buyer participant.');
    }

    if (dto.initialMessage?.trim()) {
      await this.messagingService.sendMessage({
        conversationId: conversation.id,
        senderParticipantId: buyerParticipant.id,
        uploaderUserId: userId,
        body: dto.initialMessage,
        contextLabel: this.buildContextLabel(seller.storeName, product?.name),
        extraRooms: isPlatformInquiry
          ? [`role:${UserRole.PLATFORM_ADMIN}`]
          : undefined,
        resolveActionUrl: (p) => this.resolveActionUrl(p, conversation.id),
      });
    }

    return this.getCustomerConversation(userId, conversation.id);
  }

  async listCustomerConversations(
    userId: string,
    query: ListConversationsQueryDto,
  ) {
    const res = await this.messagingService.listConversationsForUser(
      userId,
      query,
      {
        participantRole: 'BUYER',
        context: ConversationContext.MARKETPLACE,
        extraSearchOr: this.marketplaceSearchOr(query.search),
      },
    );

    const enriched = await this.attachMarketplaceContexts(res.items);

    const items = await Promise.all(
      enriched.map(async (conv) => {
        const myParticipant = conv.participants.find(
          (p) => p.userId === userId,
        );
        const unreadCount = myParticipant
          ? await this.messagingService.countUnreadForParticipant(
              conv.id,
              myParticipant.id,
              myParticipant.lastReadAt,
            )
          : 0;
        return this.mapConversationSummary(conv, userId, unreadCount);
      }),
    );

    return { items, pagination: res.pagination };
  }

  async getCustomerConversation(userId: string, conversationId: string) {
    const { conversation, myParticipant } = await this.requireUserParticipant(
      userId,
      conversationId,
    );
    const unreadCount = await this.messagingService.countUnreadForParticipant(
      conversation.id,
      myParticipant.id,
      myParticipant.lastReadAt,
    );
    return this.mapConversationSummary(conversation, userId, unreadCount);
  }

  async getCustomerMessages(
    userId: string,
    conversationId: string,
    query: ListMessagesQueryDto,
  ) {
    await this.requireUserParticipant(userId, conversationId);
    return this.messagingService.getMessages(conversationId, query);
  }

  async sendCustomerMessage(
    userId: string,
    conversationId: string,
    dto: SendMessageDto,
  ) {
    const { conversation, myParticipant } = await this.requireUserParticipant(
      userId,
      conversationId,
    );
    const ctx = conversation.marketplaceContext;
    return this.messagingService.sendMessage({
      conversationId,
      senderParticipantId: myParticipant.id,
      uploaderUserId: userId,
      body: dto.body,
      attachmentMediaIds: dto.attachmentMediaIds,
      contextLabel: this.buildContextLabel(
        ctx?.seller.storeName ?? 'TRENDY',
        ctx?.product?.name,
      ),
      extraRooms: ctx?.isPlatformInquiry
        ? [`role:${UserRole.PLATFORM_ADMIN}`]
        : undefined,
      resolveActionUrl: (p) => this.resolveActionUrl(p, conversationId),
    });
  }

  async markCustomerRead(userId: string, conversationId: string) {
    const { myParticipant } = await this.requireUserParticipant(
      userId,
      conversationId,
    );
    return this.messagingService.markConversationRead(
      conversationId,
      myParticipant.id,
    );
  }

  async archiveCustomerConversation(
    userId: string,
    conversationId: string,
    archived: boolean,
  ) {
    const { myParticipant } = await this.requireUserParticipant(
      userId,
      conversationId,
    );
    return this.messagingService.archiveConversation(
      conversationId,
      myParticipant.id,
      archived,
    );
  }

  async blockAsParticipant(
    userId: string,
    conversationId: string,
    reason?: string,
  ) {
    await this.requireUserParticipant(userId, conversationId);
    return this.messagingService.blockInConversation(
      conversationId,
      userId,
      reason,
    );
  }

  async reportAsParticipant(
    userId: string,
    conversationId: string,
    dto: ReportMessageDto,
  ) {
    const { myParticipant } = await this.requireUserParticipant(
      userId,
      conversationId,
    );
    return this.messagingService.reportInConversation({
      conversationId,
      reporterUserId: userId,
      reporterParticipantId: myParticipant.id,
      dto,
    });
  }

  async uploadAttachmentForUser(
    userId: string,
    userRole: UserRole,
    conversationId: string,
    file: UploadedImageFile | undefined,
  ) {
    const allowed = await this.messagingService.canAccessConversation(
      conversationId,
      { userId, userRole },
    );
    if (!allowed) {
      throw new ForbiddenException(
        'You are not authorized to upload attachments to this conversation.',
      );
    }
    return this.messagingService.uploadAttachment(userId, file);
  }

  async serveAttachmentForActor(
    conversationId: string,
    attachmentId: string,
    actor: { userId?: string; userRole?: UserRole; guestToken?: string },
  ) {
    let guestParticipantId: string | undefined;
    if (actor.guestToken) {
      const guest = await this.requireGuestParticipant(actor.guestToken);
      guestParticipantId = guest.id;
    }
    return this.messagingService.serveAttachment(conversationId, attachmentId, {
      userId: actor.userId,
      userRole: actor.userRole,
      guestParticipantId,
    });
  }

  // =========================================================================
  // GUEST / VISITOR FLOWS
  // =========================================================================

  async startGuestConversation(dto: StartGuestConversationDto) {
    const { seller, product } = await this.resolveMarketplaceTarget(
      dto.productId,
      dto.sellerId,
    );

    const rawToken = this.messagingService.generateSecureToken();
    const tokenHash = this.messagingService.hashToken(rawToken);
    const expiresAt = new Date(
      Date.now() + GUEST_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    const isPlatformInquiry = seller.type === SellerType.PLATFORM;

    const { conversation } =
      await this.messagingService.createOrGetConversation({
        context: ConversationContext.MARKETPLACE,
        participants: [
          {
            participantRole: 'BUYER',
            guestName: dto.guestName.trim(),
            guestEmail: dto.guestEmail.trim().toLowerCase(),
            guestTokenHash: tokenHash,
            guestTokenExpiresAt: expiresAt,
          },
          {
            userId: seller.ownerUserId,
            participantRole: isPlatformInquiry ? 'ADMIN' : 'SELLER',
          },
        ],
      });

    await this.prisma.marketplaceConversationContext.create({
      data: {
        conversationId: conversation.id,
        sellerId: seller.id,
        productId: product?.id ?? null,
        isPlatformInquiry,
      },
    });

    const guestParticipant = conversation.participants.find((p) => !p.userId);
    if (!guestParticipant) {
      throw new BadRequestException('Failed to create guest participant.');
    }

    await this.messagingService.sendMessage({
      conversationId: conversation.id,
      senderParticipantId: guestParticipant.id,
      body: dto.initialMessage,
      contextLabel: this.buildContextLabel(seller.storeName, product?.name),
      extraRooms: isPlatformInquiry
        ? [`role:${UserRole.PLATFORM_ADMIN}`]
        : undefined,
      resolveActionUrl: (p) => this.resolveActionUrl(p, conversation.id),
    });

    const summary = await this.getGuestConversation(rawToken);
    return {
      guestToken: rawToken,
      conversation: summary,
    };
  }

  async getGuestConversation(guestToken: string) {
    const guest = await this.requireGuestParticipant(guestToken);
    const conv = await this.loadConversationWithContext(guest.conversationId);
    const unreadCount = await this.messagingService.countUnreadForParticipant(
      conv.id,
      guest.id,
      guest.lastReadAt,
    );
    return this.mapConversationSummary(conv, null, unreadCount, guest.id);
  }

  async getGuestMessages(guestToken: string, query: ListMessagesQueryDto) {
    const guest = await this.requireGuestParticipant(guestToken);
    return this.messagingService.getMessages(guest.conversationId, query);
  }

  async sendGuestMessage(guestToken: string, dto: SendMessageDto) {
    const guest = await this.requireGuestParticipant(guestToken);
    const conv = await this.loadConversationWithContext(guest.conversationId);
    const ctx = conv.marketplaceContext;
    return this.messagingService.sendMessage({
      conversationId: guest.conversationId,
      senderParticipantId: guest.id,
      body: dto.body,
      contextLabel: this.buildContextLabel(
        ctx?.seller.storeName ?? 'TRENDY',
        ctx?.product?.name,
      ),
      extraRooms: ctx?.isPlatformInquiry
        ? [`role:${UserRole.PLATFORM_ADMIN}`]
        : undefined,
      resolveActionUrl: (p) => this.resolveActionUrl(p, guest.conversationId),
    });
  }

  async markGuestRead(guestToken: string) {
    const guest = await this.requireGuestParticipant(guestToken);
    return this.messagingService.markConversationRead(
      guest.conversationId,
      guest.id,
    );
  }

  async reportGuestMessage(guestToken: string, dto: ReportMessageDto) {
    const guest = await this.requireGuestParticipant(guestToken);
    return this.messagingService.reportInConversation({
      conversationId: guest.conversationId,
      reporterParticipantId: guest.id,
      dto,
    });
  }

  async requestGuestRecovery(email: string) {
    const normalized = email.trim().toLowerCase();
    const participants = await this.prisma.conversationParticipant.findMany({
      where: {
        userId: null,
        guestEmail: normalized,
      },
      select: { id: true, guestName: true },
    });

    if (participants.length > 0) {
      const rawRecovery = this.messagingService.generateSecureToken();
      const recoveryHash = this.messagingService.hashToken(rawRecovery);
      const expiresAt = new Date(
        Date.now() + GUEST_RECOVERY_TTL_HOURS * 60 * 60 * 1000,
      );

      await this.prisma.conversationParticipant.updateMany({
        where: { id: { in: participants.map((p) => p.id) } },
        data: {
          recoveryTokenHash: recoveryHash,
          recoveryExpiresAt: expiresAt,
        },
      });

      const frontendOrigin = this.config
        .get<string>('FRONTEND_URL', 'http://localhost:5173')
        .replace(/\/$/, '');
      const recoveryUrl = `${frontendOrigin}/messages/guest?recovery=${encodeURIComponent(rawRecovery)}`;
      const template = buildGuestRecoveryEmailTemplate({
        guestName: participants[0].guestName,
        recoveryUrl,
        expiresHours: GUEST_RECOVERY_TTL_HOURS,
      });

      await this.emailService.sendTransactionalEmail({
        to: {
          email: normalized,
          name: participants[0].guestName ?? undefined,
        },
        subject: template.subject,
        htmlContent: template.htmlContent,
        textContent: template.textContent,
      });
    }

    return {
      message:
        'If there are guest conversations associated with that email, a secure access link has been sent.',
    };
  }

  async redeemGuestRecovery(recoveryToken: string) {
    const recoveryHash = this.messagingService.hashToken(recoveryToken.trim());
    const participants = await this.prisma.conversationParticipant.findMany({
      where: {
        userId: null,
        recoveryTokenHash: recoveryHash,
        recoveryExpiresAt: { gt: new Date() },
      },
      select: { id: true, conversationId: true },
    });

    if (participants.length === 0) {
      throw new BadRequestException('Recovery link is invalid or has expired.');
    }

    const expiresAt = new Date(
      Date.now() + GUEST_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    const results: Array<{
      guestToken: string;
      conversation: ReturnType<
        MarketplaceMessagingService['mapConversationSummary']
      >;
    }> = [];

    for (const p of participants) {
      const freshToken = this.messagingService.generateSecureToken();
      await this.prisma.conversationParticipant.update({
        where: { id: p.id },
        data: {
          guestTokenHash: this.messagingService.hashToken(freshToken),
          guestTokenExpiresAt: expiresAt,
          recoveryTokenHash: null,
          recoveryExpiresAt: null,
        },
      });
      const conv = await this.getGuestConversation(freshToken);
      results.push({ guestToken: freshToken, conversation: conv });
    }

    return { conversations: results };
  }

  async claimGuestConversations(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, emailVerifiedAt: true },
    });
    if (!user || !user.email || !user.emailVerifiedAt) {
      throw new BadRequestException(
        'A verified email address is required to claim guest conversations.',
      );
    }

    const normalizedEmail = user.email.toLowerCase();
    const guestRows = await this.prisma.conversationParticipant.findMany({
      where: {
        userId: null,
        guestEmail: normalizedEmail,
      },
      select: { id: true, conversationId: true },
    });

    let claimedCount = 0;
    for (const row of guestRows) {
      const alreadyParticipant =
        await this.prisma.conversationParticipant.findFirst({
          where: { conversationId: row.conversationId, userId: user.id },
          select: { id: true },
        });
      if (alreadyParticipant) continue;

      await this.prisma.conversationParticipant.update({
        where: { id: row.id },
        data: {
          userId: user.id,
          guestTokenHash: null,
          guestTokenExpiresAt: null,
          recoveryTokenHash: null,
          recoveryExpiresAt: null,
        },
      });
      claimedCount += 1;
    }

    return { claimedCount };
  }

  // =========================================================================
  // INDEPENDENT SELLER INBOX
  // =========================================================================

  async listSellerConversations(
    userId: string,
    query: ListConversationsQueryDto,
  ) {
    const seller = await this.requireActiveSeller(userId);
    const res = await this.messagingService.listConversationsForUser(
      userId,
      query,
      {
        participantRole: 'SELLER',
        context: ConversationContext.MARKETPLACE,
        extraSearchOr: this.marketplaceSearchOr(query.search),
      },
    );

    const enriched = await this.attachMarketplaceContexts(res.items);
    const ownedItems = enriched.filter(
      (c) => c.marketplaceContext?.sellerId === seller.id,
    );

    const items = await Promise.all(
      ownedItems.map(async (conv) => {
        const myParticipant = conv.participants.find(
          (p) => p.userId === userId,
        );
        const unreadCount = myParticipant
          ? await this.messagingService.countUnreadForParticipant(
              conv.id,
              myParticipant.id,
              myParticipant.lastReadAt,
            )
          : 0;
        return this.mapConversationSummary(conv, userId, unreadCount);
      }),
    );

    return { items, pagination: res.pagination };
  }

  async getSellerConversation(userId: string, conversationId: string) {
    const { conversation, myParticipant } =
      await this.requireSellerConversationParticipant(userId, conversationId);
    const unreadCount = await this.messagingService.countUnreadForParticipant(
      conversation.id,
      myParticipant.id,
      myParticipant.lastReadAt,
    );
    return this.mapConversationSummary(conversation, userId, unreadCount);
  }

  async getSellerMessages(
    userId: string,
    conversationId: string,
    query: ListMessagesQueryDto,
  ) {
    await this.requireSellerConversationParticipant(userId, conversationId);
    return this.messagingService.getMessages(conversationId, query);
  }

  async sendSellerMessage(
    userId: string,
    conversationId: string,
    dto: SendMessageDto,
  ) {
    const { conversation, myParticipant } =
      await this.requireSellerConversationParticipant(userId, conversationId);
    const ctx = conversation.marketplaceContext;
    return this.messagingService.sendMessage({
      conversationId,
      senderParticipantId: myParticipant.id,
      uploaderUserId: userId,
      body: dto.body,
      attachmentMediaIds: dto.attachmentMediaIds,
      contextLabel: this.buildContextLabel(
        ctx?.seller.storeName ?? 'Store',
        ctx?.product?.name,
      ),
      resolveActionUrl: (p) => this.resolveActionUrl(p, conversationId),
    });
  }

  async markSellerRead(userId: string, conversationId: string) {
    const { myParticipant } = await this.requireSellerConversationParticipant(
      userId,
      conversationId,
    );
    return this.messagingService.markConversationRead(
      conversationId,
      myParticipant.id,
    );
  }

  async archiveSellerConversation(
    userId: string,
    conversationId: string,
    archived: boolean,
  ) {
    const { myParticipant } = await this.requireSellerConversationParticipant(
      userId,
      conversationId,
    );
    return this.messagingService.archiveConversation(
      conversationId,
      myParticipant.id,
      archived,
    );
  }

  // =========================================================================
  // PLATFORM ADMIN INBOX & MODERATION
  // =========================================================================

  async listAdminPlatformConversations(
    adminUserId: string,
    query: ListConversationsQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();

    const where: Prisma.ConversationWhereInput = {
      context: ConversationContext.MARKETPLACE,
      marketplaceContext: { isPlatformInquiry: true },
      ...(search
        ? {
            OR: [
              { lastMessagePreview: { contains: search, mode: 'insensitive' } },
              {
                marketplaceContext: {
                  product: { name: { contains: search, mode: 'insensitive' } },
                },
              },
              {
                participants: {
                  some: {
                    OR: [
                      { guestName: { contains: search, mode: 'insensitive' } },
                      {
                        user: {
                          OR: [
                            {
                              firstName: {
                                contains: search,
                                mode: 'insensitive',
                              },
                            },
                            {
                              lastName: {
                                contains: search,
                                mode: 'insensitive',
                              },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.conversation.count({ where }),
      this.prisma.conversation.findMany({
        where,
        orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: this.conversationInclude(),
      }),
    ]);

    const items = await Promise.all(
      rows.map(async (conv) => {
        const myParticipant = conv.participants.find(
          (p) => p.userId === adminUserId,
        );
        const unreadCount = myParticipant
          ? await this.messagingService.countUnreadForParticipant(
              conv.id,
              myParticipant.id,
              myParticipant.lastReadAt,
            )
          : await this.prisma.message.count({
              where: {
                conversationId: conv.id,
                senderParticipant: { participantRole: 'BUYER' },
                reads: { none: {} },
              },
            });
        return this.mapConversationSummary(conv, adminUserId, unreadCount);
      }),
    );

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getAdminConversation(adminUserId: string, conversationId: string) {
    const conv = await this.requireAdminAuthorizedConversation(conversationId);
    const myParticipant = conv.participants.find(
      (p) => p.userId === adminUserId,
    );
    const unreadCount = myParticipant
      ? await this.messagingService.countUnreadForParticipant(
          conv.id,
          myParticipant.id,
          myParticipant.lastReadAt,
        )
      : 0;
    return this.mapConversationSummary(conv, adminUserId, unreadCount);
  }

  async getAdminMessages(conversationId: string, query: ListMessagesQueryDto) {
    await this.requireAdminAuthorizedConversation(conversationId);
    return this.messagingService.getMessages(conversationId, query);
  }

  async sendAdminMessage(
    adminUserId: string,
    conversationId: string,
    dto: SendMessageDto,
  ) {
    const conv = await this.requireAdminAuthorizedConversation(conversationId);
    if (!conv.marketplaceContext?.isPlatformInquiry) {
      throw new ForbiddenException(
        'Platform Admins can only reply directly to TRENDY-owned product inquiries.',
      );
    }

    let adminParticipant = conv.participants.find(
      (p) => p.userId === adminUserId,
    );
    if (!adminParticipant) {
      adminParticipant = await this.prisma.conversationParticipant.create({
        data: {
          conversationId,
          userId: adminUserId,
          participantRole: 'ADMIN',
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              role: true,
            },
          },
        },
      });
    }

    return this.messagingService.sendMessage({
      conversationId,
      senderParticipantId: adminParticipant.id,
      uploaderUserId: adminUserId,
      body: dto.body,
      attachmentMediaIds: dto.attachmentMediaIds,
      contextLabel: this.buildContextLabel(
        'TRENDY Official',
        conv.marketplaceContext.product?.name,
      ),
      resolveActionUrl: (p) => this.resolveActionUrl(p, conversationId),
    });
  }

  async markAdminRead(adminUserId: string, conversationId: string) {
    const conv = await this.requireAdminAuthorizedConversation(conversationId);
    const adminParticipant = conv.participants.find(
      (p) => p.userId === adminUserId,
    );
    if (!adminParticipant) {
      return { readAt: new Date().toISOString() };
    }
    return this.messagingService.markConversationRead(
      conversationId,
      adminParticipant.id,
    );
  }

  async listReports(status?: MessageReportStatus) {
    const reports = await this.messagingService.listReportsForAdmin(status);
    const conversationIds = Array.from(
      new Set(reports.map((r) => r.conversationId)),
    );
    if (conversationIds.length === 0) return [];

    const contexts = await this.prisma.marketplaceConversationContext.findMany({
      where: { conversationId: { in: conversationIds } },
      select: {
        conversationId: true,
        isPlatformInquiry: true,
        seller: { select: { id: true, storeName: true, slug: true } },
        product: { select: { id: true, name: true, slug: true } },
      },
    });
    const ctxByConv = new Map(contexts.map((c) => [c.conversationId, c]));

    return reports.map((r) => {
      const ctx = ctxByConv.get(r.conversationId) ?? null;
      return {
        ...r,
        conversation: {
          ...r.conversation,
          marketplaceContext: ctx
            ? {
                isPlatformInquiry: ctx.isPlatformInquiry,
                seller: ctx.seller,
                product: ctx.product,
              }
            : null,
        },
      };
    });
  }

  async reviewReport(
    adminUserId: string,
    reportId: string,
    dto: ReviewReportDto,
  ) {
    return this.messagingService.reviewReportForAdmin(
      adminUserId,
      reportId,
      dto,
    );
  }

  // =========================================================================
  // PUBLIC STORE PROFILE
  // =========================================================================

  async getPublicStoreProfile(slug: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { slug },
      select: {
        id: true,
        type: true,
        status: true,
        storeName: true,
        slug: true,
        description: true,
        city: true,
        district: true,
        logoMedia: { select: { url: true } },
        bannerMedia: { select: { url: true } },
      },
    });

    if (!seller || seller.status !== SellerStatus.ACTIVE) {
      throw new NotFoundException('Store not found.');
    }

    const products = await this.prisma.product.findMany({
      where: {
        sellerId: seller.id,
        status: ProductStatus.PUBLISHED,
        category: { isActive: true },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 12,
      select: {
        id: true,
        name: true,
        slug: true,
        basePriceRwf: true,
        compareAtPriceRwf: true,
        isAvailable: true,
        isFeatured: true,
        category: { select: { id: true, name: true, slug: true } },
        images: {
          orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }],
          take: 1,
          include: { media: { select: { url: true } } },
        },
      },
    });

    return {
      id: seller.id,
      type: seller.type,
      storeName: seller.storeName,
      slug: seller.slug,
      description: seller.description,
      city: seller.city,
      district: seller.district,
      logoUrl: seller.logoMedia?.url ?? null,
      bannerUrl: seller.bannerMedia?.url ?? null,
      products: products.map(({ images, ...p }) => ({
        ...p,
        primaryImageUrl: images[0]?.media.url ?? null,
      })),
    };
  }

  // =========================================================================
  // INTERNAL HELPERS
  // =========================================================================

  private async resolveMarketplaceTarget(
    productId?: string,
    sellerId?: string,
  ) {
    if (!productId && !sellerId) {
      throw new BadRequestException(
        'Either productId or sellerId must be provided.',
      );
    }

    if (productId) {
      const product = await this.prisma.product.findUnique({
        where: { id: productId },
        include: {
          seller: true,
        },
      });
      if (
        !product ||
        product.status !== ProductStatus.PUBLISHED ||
        product.seller.status !== SellerStatus.ACTIVE
      ) {
        throw new NotFoundException('Product not found or unavailable.');
      }
      return { seller: product.seller, product };
    }

    const seller = await this.prisma.seller.findUnique({
      where: { id: sellerId },
    });
    if (!seller || seller.status !== SellerStatus.ACTIVE) {
      throw new NotFoundException('Store not found or unavailable.');
    }
    return { seller, product: null };
  }

  private async requireActiveSeller(userId: string) {
    const seller = await this.prisma.seller.findUnique({
      where: { ownerUserId: userId },
    });
    if (!seller || seller.status !== SellerStatus.ACTIVE) {
      throw new ForbiddenException('Active seller profile is required.');
    }
    return seller;
  }

  private async requireUserParticipant(userId: string, conversationId: string) {
    const conversation = await this.loadConversationWithContext(conversationId);
    const myParticipant = conversation.participants.find(
      (p) => p.userId === userId,
    );
    if (!myParticipant) {
      throw new ForbiddenException(
        'You do not have access to this conversation.',
      );
    }
    return { conversation, myParticipant };
  }

  private async requireSellerConversationParticipant(
    userId: string,
    conversationId: string,
  ) {
    const seller = await this.requireActiveSeller(userId);
    const { conversation, myParticipant } = await this.requireUserParticipant(
      userId,
      conversationId,
    );
    if (conversation.marketplaceContext?.sellerId !== seller.id) {
      throw new ForbiddenException(
        'This conversation does not belong to your store.',
      );
    }
    return { conversation, myParticipant, seller };
  }

  private async requireAdminAuthorizedConversation(conversationId: string) {
    const conversation = await this.loadConversationWithContext(conversationId);
    const isPlatform = Boolean(
      conversation.marketplaceContext?.isPlatformInquiry,
    );

    if (!isPlatform) {
      const openReport = await this.prisma.messageReport.findFirst({
        where: {
          conversationId,
          status: MessageReportStatus.OPEN,
        },
        select: { id: true },
      });
      if (!openReport) {
        throw new ForbiddenException(
          'Admin access is restricted to TRENDY-owned inquiries or reported conversations.',
        );
      }
    }

    return conversation;
  }

  private async requireGuestParticipant(rawToken: string) {
    const trimmed = rawToken?.trim();
    if (!trimmed) {
      throw new ForbiddenException('Guest access token is required.');
    }
    const tokenHash = this.messagingService.hashToken(trimmed);
    const participant = await this.prisma.conversationParticipant.findUnique({
      where: { guestTokenHash: tokenHash },
    });
    if (
      !participant ||
      (participant.guestTokenExpiresAt &&
        participant.guestTokenExpiresAt <= new Date())
    ) {
      throw new ForbiddenException(
        'Guest access token is invalid or has expired.',
      );
    }
    return participant;
  }

  private async loadConversationWithContext(conversationId: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: this.conversationInclude(),
    });
    if (!conv) {
      throw new NotFoundException('Conversation not found.');
    }
    return conv;
  }

  private conversationInclude() {
    return {
      participants: {
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              role: true,
            },
          },
        },
      },
      blocks: {
        select: {
          id: true,
          blockerUserId: true,
        },
      },
      marketplaceContext: {
        include: {
          seller: {
            select: {
              id: true,
              storeName: true,
              slug: true,
              type: true,
            },
          },
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              basePriceRwf: true,
              images: {
                orderBy: [
                  { isPrimary: 'desc' as const },
                  { sortOrder: 'asc' as const },
                ],
                take: 1,
                include: { media: { select: { url: true } } },
              },
            },
          },
        },
      },
    };
  }

  private marketplaceSearchOr(
    search?: string,
  ): Prisma.ConversationWhereInput[] {
    const trimmed = search?.trim();
    if (!trimmed) return [];
    return [
      {
        marketplaceContext: {
          OR: [
            { product: { name: { contains: trimmed, mode: 'insensitive' } } },
            {
              seller: { storeName: { contains: trimmed, mode: 'insensitive' } },
            },
          ],
        },
      },
    ];
  }

  private async attachMarketplaceContexts<T extends { id: string }>(
    conversations: T[],
  ) {
    if (conversations.length === 0) {
      return conversations.map((c) => ({ ...c, marketplaceContext: null }));
    }

    const contexts = await this.prisma.marketplaceConversationContext.findMany({
      where: { conversationId: { in: conversations.map((c) => c.id) } },
      include: {
        seller: {
          select: {
            id: true,
            storeName: true,
            slug: true,
            type: true,
          },
        },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            basePriceRwf: true,
            images: {
              orderBy: [
                { isPrimary: 'desc' as const },
                { sortOrder: 'asc' as const },
              ],
              take: 1,
              include: { media: { select: { url: true } } },
            },
          },
        },
      },
    });

    const ctxMap = new Map(contexts.map((ctx) => [ctx.conversationId, ctx]));
    return conversations.map((c) => ({
      ...c,
      marketplaceContext: ctxMap.get(c.id) ?? null,
    }));
  }

  private buildContextLabel(storeName: string, productName?: string | null) {
    return productName ? `${productName} (${storeName})` : storeName;
  }

  private resolveActionUrl(
    participant: { userId: string | null; participantRole: string | null },
    conversationId: string,
  ): string {
    if (!participant.userId) {
      return '/messages/guest';
    }
    if (participant.participantRole === 'ADMIN') {
      return `/admin/messages?conversation=${conversationId}`;
    }
    if (participant.participantRole === 'SELLER') {
      return `/seller/messages?conversation=${conversationId}`;
    }
    return `/account/messages?conversation=${conversationId}`;
  }

  private mapConversationSummary(
    conv: Prisma.ConversationGetPayload<{
      include: ReturnType<MarketplaceMessagingService['conversationInclude']>;
    }>,
    viewerUserId: string | null,
    unreadCount: number,
    viewerParticipantId?: string,
  ) {
    const myParticipant = viewerUserId
      ? conv.participants.find((p) => p.userId === viewerUserId)
      : viewerParticipantId
        ? conv.participants.find((p) => p.id === viewerParticipantId)
        : undefined;

    const counterpart = conv.participants.find(
      (p) => p.id !== myParticipant?.id,
    );

    const counterpartName = counterpart
      ? counterpart.user
        ? `${counterpart.user.firstName ?? ''} ${counterpart.user.lastName ?? ''}`.trim() ||
          (counterpart.participantRole === 'ADMIN'
            ? 'TRENDY Official'
            : 'TRENDY Member')
        : counterpart.guestName || 'Guest Visitor'
      : 'TRENDY';

    const ctx = conv.marketplaceContext;
    const isBlocked = conv.blocks.length > 0;
    const blockedByMe = Boolean(
      viewerUserId && conv.blocks.some((b) => b.blockerUserId === viewerUserId),
    );

    return {
      id: conv.id,
      context: conv.context,
      lastMessageAt: conv.lastMessageAt?.toISOString() ?? null,
      lastMessagePreview: conv.lastMessagePreview,
      createdAt: conv.createdAt.toISOString(),
      unreadCount,
      isArchived: Boolean(myParticipant?.archivedAt),
      isBlocked,
      blockedByMe,
      myParticipantId: myParticipant?.id ?? null,
      counterpart: {
        name: counterpartName,
        isGuest: Boolean(counterpart && !counterpart.userId),
        role: counterpart?.participantRole ?? null,
      },
      marketplace: ctx
        ? {
            isPlatformInquiry: ctx.isPlatformInquiry,
            seller: ctx.seller,
            product: ctx.product
              ? {
                  id: ctx.product.id,
                  name: ctx.product.name,
                  slug: ctx.product.slug,
                  basePriceRwf: ctx.product.basePriceRwf,
                  primaryImageUrl: ctx.product.images[0]?.media.url ?? null,
                }
              : null,
          }
        : null,
    };
  }
}
