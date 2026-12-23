import { forwardRef, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { UserRole } from '@prisma/client';
import { createHash } from 'crypto';
import type { Server, Socket } from 'socket.io';
import type { JwtPayload } from '../auth/interfaces/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { MessagingService } from './messaging.service';

interface SocketActor {
  userId?: string;
  userRole?: UserRole;
  guestParticipantId?: string;
  guestConversationId?: string;
}

interface MessagingSocket extends Socket {
  data: {
    actor?: SocketActor;
  };
}

@WebSocketGateway({
  namespace: '/messaging',
  cors: {
    origin: true,
    credentials: true,
  },
})
export class MessagingGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(MessagingGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => MessagingService))
    private readonly messagingService: MessagingService,
  ) {}

  async handleConnection(client: MessagingSocket): Promise<void> {
    try {
      const actor = await this.authenticateSocket(client);
      if (!actor) {
        client.disconnect(true);
        return;
      }

      client.data.actor = actor;

      if (actor.userId) {
        await client.join(`user:${actor.userId}`);
        if (actor.userRole) {
          await client.join(`role:${actor.userRole}`);
        }
      } else if (actor.guestParticipantId && actor.guestConversationId) {
        await client.join(`guest:${actor.guestParticipantId}`);
        await client.join(`conversation:${actor.guestConversationId}`);
      }
    } catch (err) {
      this.logger.debug(
        `Socket connection rejected: ${err instanceof Error ? err.message : 'unauthorized'}`,
      );
      client.disconnect(true);
    }
  }

  @SubscribeMessage('conversation:join')
  async handleJoinConversation(
    @ConnectedSocket() client: MessagingSocket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    const actor = client.data.actor;
    const conversationId = payload?.conversationId;
    if (!actor || !conversationId) {
      return { ok: false };
    }

    const allowed = await this.messagingService.canAccessConversation(
      conversationId,
      actor,
    );
    if (!allowed) {
      return { ok: false, error: 'Forbidden' };
    }

    await client.join(`conversation:${conversationId}`);
    return { ok: true };
  }

  @SubscribeMessage('conversation:leave')
  async handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId?: string },
  ) {
    if (payload?.conversationId) {
      await client.leave(`conversation:${payload.conversationId}`);
    }
    return { ok: true };
  }

  emitMessageCreated(params: {
    conversationId: string;
    recipientUserIds: string[];
    recipientGuestParticipantIds: string[];
    extraRooms?: string[];
    message: unknown;
  }): void {
    if (!this.server) return;

    this.server
      .to(`conversation:${params.conversationId}`)
      .emit('message:new', {
        conversationId: params.conversationId,
        message: params.message,
      });

    for (const userId of params.recipientUserIds) {
      this.server.to(`user:${userId}`).emit('inbox:update', {
        conversationId: params.conversationId,
        message: params.message,
      });
    }

    for (const guestId of params.recipientGuestParticipantIds) {
      this.server.to(`guest:${guestId}`).emit('inbox:update', {
        conversationId: params.conversationId,
        message: params.message,
      });
    }

    for (const room of params.extraRooms ?? []) {
      this.server.to(room).emit('inbox:update', {
        conversationId: params.conversationId,
        message: params.message,
      });
    }
  }

  emitConversationRead(params: {
    conversationId: string;
    participantId: string;
    readAt: string;
  }): void {
    if (!this.server) return;
    this.server
      .to(`conversation:${params.conversationId}`)
      .emit('conversation:read', params);
  }

  private async authenticateSocket(
    client: Socket,
  ): Promise<SocketActor | null> {
    const authObj = (client.handshake.auth ?? {}) as Record<string, unknown>;
    const rawBearer =
      typeof authObj.token === 'string'
        ? authObj.token
        : typeof client.handshake.headers.authorization === 'string'
          ? client.handshake.headers.authorization.replace(/^Bearer\s+/i, '')
          : undefined;

    if (rawBearer) {
      const secret = this.configService.get<string>('JWT_ACCESS_SECRET');
      if (!secret) return null;

      const payload = await this.jwtService.verifyAsync<JwtPayload>(rawBearer, {
        secret,
      });

      const session = await this.prisma.session.findUnique({
        where: { id: payload.sessionId },
        select: { userId: true, revokedAt: true, expiresAt: true },
      });

      if (
        !session ||
        session.userId !== payload.sub ||
        session.revokedAt ||
        session.expiresAt <= new Date()
      ) {
        return null;
      }

      return {
        userId: payload.sub,
        userRole: payload.role,
      };
    }

    const rawGuestToken =
      typeof authObj.guestToken === 'string' ? authObj.guestToken.trim() : '';
    if (rawGuestToken) {
      const tokenHash = createHash('sha256')
        .update(rawGuestToken)
        .digest('hex');
      const guest = await this.prisma.conversationParticipant.findUnique({
        where: { guestTokenHash: tokenHash },
        select: {
          id: true,
          conversationId: true,
          guestTokenExpiresAt: true,
        },
      });

      if (
        !guest ||
        (guest.guestTokenExpiresAt && guest.guestTokenExpiresAt <= new Date())
      ) {
        return null;
      }

      return {
        guestParticipantId: guest.id,
        guestConversationId: guest.conversationId,
      };
    }

    return null;
  }
}
