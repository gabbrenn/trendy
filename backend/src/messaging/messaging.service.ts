import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ConversationContext,
  MediaVisibility,
  MessageReportStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { MediaService, type UploadedImageFile } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  ListConversationsQueryDto,
  ListMessagesQueryDto,
  ReportMessageDto,
  ReviewReportDto,
} from './dto/messaging.dto';
import { MessagingNotificationService } from './messaging-notification.service';
import { MessagingGateway } from './messaging.gateway';

export interface MessagingActor {
  userId?: string;
  userRole?: UserRole;
  guestParticipantId?: string;
}

export interface CreateParticipantInput {
  userId?: string;
  participantRole?: string;
  guestName?: string;
  guestEmail?: string;
  guestTokenHash?: string;
  guestTokenExpiresAt?: Date;
}

export type ConversationAccessResolver = (
  conversationId: string,
  actor: MessagingActor,
) => Promise<boolean>;

@Injectable()
export class MessagingService {
  private readonly accessResolvers = new Map<
    ConversationContext,
    ConversationAccessResolver
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mediaService: MediaService,
    private readonly notificationService: MessagingNotificationService,
    @Inject(forwardRef(() => MessagingGateway))
    private readonly gateway: MessagingGateway,
  ) {}

  registerAccessResolver(
    context: ConversationContext,
    resolver: ConversationAccessResolver,
  ): void {
    this.accessResolvers.set(context, resolver);
  }

  generateSecureToken(): string {
    return randomBytes(32).toString('hex');
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  async createOrGetConversation(params: {
    context: ConversationContext;
    contextKey?: string;
    participants: CreateParticipantInput[];
  }) {
    if (params.contextKey) {
      const existing = await this.prisma.conversation.findUnique({
        where: { contextKey: params.contextKey },
        include: {
          participants: true,
        },
      });
      if (existing) {
        return { conversation: existing, created: false };
      }
    }

    try {
      const conversation = await this.prisma.conversation.create({
        data: {
          context: params.context,
          contextKey: params.contextKey ?? null,
          participants: {
            create: params.participants.map((p) => ({
              userId: p.userId ?? null,
              participantRole: p.participantRole ?? null,
              guestName: p.guestName ?? null,
              guestEmail: p.guestEmail ?? null,
              guestTokenHash: p.guestTokenHash ?? null,
              guestTokenExpiresAt: p.guestTokenExpiresAt ?? null,
            })),
          },
        },
        include: {
          participants: true,
        },
      });

      return { conversation, created: true };
    } catch (err) {
      if (
        params.contextKey &&
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const existing = await this.prisma.conversation.findUnique({
          where: { contextKey: params.contextKey },
          include: { participants: true },
        });
        if (existing) {
          return { conversation: existing, created: false };
        }
      }
      throw err;
    }
  }

  async canAccessConversation(
    conversationId: string,
    actor: MessagingActor,
  ): Promise<boolean> {
    if (actor.guestParticipantId) {
      const participant = await this.prisma.conversationParticipant.findFirst({
        where: { id: actor.guestParticipantId, conversationId },
        select: { id: true },
      });
      return Boolean(participant);
    }

    if (!actor.userId) return false;

    const participant = await this.prisma.conversationParticipant.findFirst({
      where: { conversationId, userId: actor.userId },
      select: { id: true },
    });
    if (participant) return true;

    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { context: true },
    });
    if (!conv) return false;

    const resolver = this.accessResolvers.get(conv.context);
    if (resolver) {
      return resolver(conversationId, actor);
    }

    return false;
  }

  async sendMessage(params: {
    conversationId: string;
    senderParticipantId: string;
    uploaderUserId?: string;
    body: string;
    attachmentMediaIds?: string[];
    contextLabel: string;
    resolveActionUrl: (participant: {
      userId: string | null;
      participantRole: string | null;
    }) => string;
    extraRooms?: string[];
  }) {
    const trimmedBody = params.body.trim();
    if (!trimmedBody) {
      throw new BadRequestException('Message body cannot be empty.');
    }

    const activeBlock = await this.prisma.conversationBlock.findFirst({
      where: { conversationId: params.conversationId },
      select: { id: true },
    });
    if (activeBlock) {
      throw new ForbiddenException(
        'Messaging is disabled because a participant has blocked this conversation.',
      );
    }

    const mediaIds = Array.from(new Set(params.attachmentMediaIds ?? []));
    if (mediaIds.length > 0) {
      if (!params.uploaderUserId) {
        throw new ForbiddenException(
          'Only registered participants can attach uploaded files.',
        );
      }
      const validMedia = await this.prisma.media.findMany({
        where: {
          id: { in: mediaIds },
          uploadedById: params.uploaderUserId,
        },
        select: { id: true },
      });
      if (validMedia.length !== mediaIds.length) {
        throw new BadRequestException('One or more attachments are invalid.');
      }
    }

    const now = new Date();
    const preview =
      trimmedBody.length > 160
        ? `${trimmedBody.slice(0, 157)}...`
        : trimmedBody;

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId: params.conversationId,
          senderParticipantId: params.senderParticipantId,
          body: trimmedBody,
          ...(mediaIds.length > 0
            ? {
                attachments: {
                  create: mediaIds.map((mediaId) => ({ mediaId })),
                },
              }
            : {}),
        },
        include: {
          senderParticipant: {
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
          attachments: {
            include: {
              media: {
                select: {
                  id: true,
                  mimeType: true,
                  sizeBytes: true,
                  originalName: true,
                },
              },
            },
          },
          reads: {
            select: {
              participantId: true,
              readAt: true,
            },
          },
        },
      });

      await tx.conversation.update({
        where: { id: params.conversationId },
        data: {
          lastMessageAt: now,
          lastMessagePreview: preview,
        },
      });

      await tx.conversationParticipant.update({
        where: { id: params.senderParticipantId },
        data: { lastReadAt: now, archivedAt: null },
      });

      await tx.conversationParticipant.updateMany({
        where: {
          conversationId: params.conversationId,
          id: { not: params.senderParticipantId },
          archivedAt: { not: null },
        },
        data: { archivedAt: null },
      });

      return created;
    });

    const mapped = this.mapMessage(message, params.conversationId);

    const otherParticipants =
      await this.prisma.conversationParticipant.findMany({
        where: {
          conversationId: params.conversationId,
          id: { not: params.senderParticipantId },
        },
        select: { id: true, userId: true },
      });

    this.gateway.emitMessageCreated({
      conversationId: params.conversationId,
      recipientUserIds: otherParticipants
        .map((p) => p.userId)
        .filter((id): id is string => Boolean(id)),
      recipientGuestParticipantIds: otherParticipants
        .filter((p) => !p.userId)
        .map((p) => p.id),
      extraRooms: params.extraRooms,
      message: mapped,
    });

    void this.notificationService.notifyNewMessage({
      conversationId: params.conversationId,
      senderParticipantId: params.senderParticipantId,
      contextLabel: params.contextLabel,
      resolveActionUrl: params.resolveActionUrl,
    });

    return mapped;
  }

  async getMessages(conversationId: string, query: ListMessagesQueryDto) {
    const limit = query.limit ?? 30;
    let cursorCreatedAt: Date | undefined;

    if (query.cursor) {
      const cursorMsg = await this.prisma.message.findFirst({
        where: { id: query.cursor, conversationId },
        select: { createdAt: true },
      });
      if (cursorMsg) {
        cursorCreatedAt = cursorMsg.createdAt;
      }
    }

    const rows = await this.prisma.message.findMany({
      where: {
        conversationId,
        deletedAt: null,
        ...(cursorCreatedAt ? { createdAt: { lt: cursorCreatedAt } } : {}),
      },
      orderBy: [{ createdAt: 'desc' }],
      take: limit + 1,
      include: {
        senderParticipant: {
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
        attachments: {
          include: {
            media: {
              select: {
                id: true,
                mimeType: true,
                sizeBytes: true,
                originalName: true,
              },
            },
          },
        },
        reads: {
          select: {
            participantId: true,
            readAt: true,
          },
        },
      },
    });

    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const chronological = [...sliced].reverse();

    return {
      items: chronological.map((m) => this.mapMessage(m, conversationId)),
      nextCursor: hasMore && chronological[0] ? chronological[0].id : null,
      hasMore,
    };
  }

  async markConversationRead(conversationId: string, participantId: string) {
    const now = new Date();
    await this.prisma.conversationParticipant.update({
      where: { id: participantId },
      data: { lastReadAt: now },
    });

    const unreadMessages = await this.prisma.message.findMany({
      where: {
        conversationId,
        senderParticipantId: { not: participantId },
        reads: { none: { participantId } },
      },
      select: { id: true },
      take: 200,
    });

    if (unreadMessages.length > 0) {
      await this.prisma.messageRead.createMany({
        data: unreadMessages.map((m) => ({
          messageId: m.id,
          participantId,
          readAt: now,
        })),
        skipDuplicates: true,
      });
    }

    this.gateway.emitConversationRead({
      conversationId,
      participantId,
      readAt: now.toISOString(),
    });

    return { readAt: now.toISOString() };
  }

  async archiveConversation(
    conversationId: string,
    participantId: string,
    archived: boolean,
  ) {
    await this.prisma.conversationParticipant.update({
      where: { id: participantId },
      data: { archivedAt: archived ? new Date() : null },
    });
    return { archived };
  }

  async blockInConversation(
    conversationId: string,
    blockerUserId: string,
    reason?: string,
  ) {
    const participants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId },
      select: { id: true, userId: true },
    });

    const blockerParticipant = participants.find(
      (p) => p.userId === blockerUserId,
    );
    if (!blockerParticipant) {
      throw new ForbiddenException(
        'You are not a participant in this conversation.',
      );
    }

    const target = participants.find((p) => p.id !== blockerParticipant.id);

    await this.prisma.conversationBlock.upsert({
      where: {
        conversationId_blockerUserId: {
          conversationId,
          blockerUserId,
        },
      },
      create: {
        conversationId,
        blockerUserId,
        blockedUserId: target?.userId ?? null,
        blockedParticipantId: target?.id ?? null,
        reason: reason?.trim() || null,
      },
      update: {
        reason: reason?.trim() || null,
      },
    });

    return { blocked: true };
  }

  async reportInConversation(params: {
    conversationId: string;
    reporterUserId?: string;
    reporterParticipantId?: string;
    dto: ReportMessageDto;
  }) {
    if (params.dto.messageId) {
      const msg = await this.prisma.message.findFirst({
        where: {
          id: params.dto.messageId,
          conversationId: params.conversationId,
        },
        select: { id: true },
      });
      if (!msg) {
        throw new BadRequestException(
          'Reported message does not belong to this conversation.',
        );
      }
    }

    return this.prisma.messageReport.create({
      data: {
        conversationId: params.conversationId,
        messageId: params.dto.messageId ?? null,
        reporterUserId: params.reporterUserId ?? null,
        reporterParticipantId: params.reporterParticipantId ?? null,
        reason: params.dto.reason.trim(),
        details: params.dto.details?.trim() || null,
      },
    });
  }

  async uploadAttachment(
    uploaderUserId: string,
    file: UploadedImageFile | undefined,
  ) {
    const media = await this.mediaService.uploadImage(
      uploaderUserId,
      file,
      'messages',
      MediaVisibility.PRIVATE,
    );
    return {
      mediaId: media.id,
      mimeType: media.mimeType,
      sizeBytes: media.sizeBytes,
      originalName: media.originalName,
    };
  }

  async serveAttachment(
    conversationId: string,
    attachmentId: string,
    actor: MessagingActor,
  ) {
    const allowed = await this.canAccessConversation(conversationId, actor);
    if (!allowed) {
      throw new ForbiddenException(
        'You do not have access to this attachment.',
      );
    }

    const attachment = await this.prisma.messageAttachment.findFirst({
      where: {
        id: attachmentId,
        message: { conversationId },
      },
      include: {
        media: {
          select: { id: true, uploadedById: true },
        },
      },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found.');
    }

    return this.mediaService.getMediaForServing(
      attachment.mediaId,
      attachment.media.uploadedById,
    );
  }

  async countUnreadForParticipant(
    conversationId: string,
    participantId: string,
    lastReadAt: Date | null,
  ): Promise<number> {
    return this.prisma.message.count({
      where: {
        conversationId,
        deletedAt: null,
        senderParticipantId: { not: participantId },
        ...(lastReadAt ? { createdAt: { gt: lastReadAt } } : {}),
      },
    });
  }

  async getUnreadCountForUser(
    userId: string,
    participantRole?: string,
  ): Promise<number> {
    const participants = await this.prisma.conversationParticipant.findMany({
      where: {
        userId,
        archivedAt: null,
        ...(participantRole ? { participantRole } : {}),
      },
      select: {
        id: true,
        conversationId: true,
        lastReadAt: true,
      },
    });

    let total = 0;
    for (const p of participants) {
      total += await this.countUnreadForParticipant(
        p.conversationId,
        p.id,
        p.lastReadAt,
      );
    }
    return total;
  }

  async listConversationsForUser(
    userId: string,
    query: ListConversationsQueryDto,
    filter?: {
      participantRole?: string;
      context?: ConversationContext;
      extraSearchOr?: Prisma.ConversationWhereInput[];
    },
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const archived = query.archived === 'true';
    const search = query.search?.trim();

    const where: Prisma.ConversationWhereInput = {
      ...(filter?.context ? { context: filter.context } : {}),
      participants: {
        some: {
          userId,
          ...(filter?.participantRole
            ? { participantRole: filter.participantRole }
            : {}),
          archivedAt: archived ? { not: null } : null,
        },
      },
      ...(search
        ? {
            OR: [
              { lastMessagePreview: { contains: search, mode: 'insensitive' } },
              ...(filter?.extraSearchOr ?? []),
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
        include: {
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
        },
      }),
    ]);

    return {
      items: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async listReportsForAdmin(status?: MessageReportStatus) {
    return this.prisma.messageReport.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
      include: {
        message: {
          select: {
            id: true,
            body: true,
            createdAt: true,
          },
        },
        reporterUser: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        reporterParticipant: {
          select: {
            id: true,
            guestName: true,
          },
        },
        conversation: {
          select: {
            id: true,
            context: true,
            lastMessageAt: true,
          },
        },
      },
    });
  }

  async reviewReportForAdmin(
    adminUserId: string,
    reportId: string,
    dto: ReviewReportDto,
  ) {
    const existing = await this.prisma.messageReport.findUnique({
      where: { id: reportId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Report not found.');
    }

    return this.prisma.messageReport.update({
      where: { id: reportId },
      data: {
        status: dto.status,
        resolutionNote: dto.resolutionNote?.trim() || null,
        reviewedById: adminUserId,
        reviewedAt: new Date(),
      },
    });
  }

  private mapMessage(
    msg: Prisma.MessageGetPayload<{
      include: {
        senderParticipant: {
          include: {
            user: {
              select: {
                id: true;
                firstName: true;
                lastName: true;
                role: true;
              };
            };
          };
        };
        attachments: {
          include: {
            media: {
              select: {
                id: true;
                mimeType: true;
                sizeBytes: true;
                originalName: true;
              };
            };
          };
        };
        reads: {
          select: {
            participantId: true;
            readAt: true;
          };
        };
      };
    }>,
    conversationId: string,
  ) {
    const sp = msg.senderParticipant;
    const senderName = sp.user
      ? `${sp.user.firstName ?? ''} ${sp.user.lastName ?? ''}`.trim() ||
        (sp.user.role === UserRole.PLATFORM_ADMIN ? 'TRENDY Support' : 'Member')
      : sp.guestName || 'Guest Visitor';

    return {
      id: msg.id,
      conversationId: msg.conversationId,
      senderParticipantId: msg.senderParticipantId,
      senderUserId: sp.userId,
      senderRole: sp.participantRole,
      senderName,
      isGuestSender: !sp.userId,
      body: msg.body,
      createdAt: msg.createdAt.toISOString(),
      attachments: msg.attachments.map((att) => ({
        id: att.id,
        mediaId: att.mediaId,
        mimeType: att.media.mimeType,
        sizeBytes: att.media.sizeBytes,
        originalName: att.media.originalName,
        url: `/api/messages/conversations/${conversationId}/attachments/${att.id}`,
      })),
      reads: msg.reads.map((r) => ({
        participantId: r.participantId,
        readAt: r.readAt.toISOString(),
      })),
    };
  }
}
