import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildNewMessageEmailTemplate } from '../mail/email-templates';
import { EmailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

const EMAIL_COOLDOWN_MS = 15 * 60 * 1000;

@Injectable()
export class MessagingNotificationService {
  private readonly logger = new Logger(MessagingNotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  async notifyNewMessage(params: {
    conversationId: string;
    senderParticipantId: string;
    contextLabel: string;
    resolveActionUrl: (participant: {
      userId: string | null;
      participantRole: string | null;
    }) => string;
  }): Promise<void> {
    const recipients = await this.prisma.conversationParticipant.findMany({
      where: {
        conversationId: params.conversationId,
        id: { not: params.senderParticipantId },
      },
      include: {
        user: {
          select: {
            email: true,
            firstName: true,
            preferences: {
              select: { emailNotifications: true },
            },
          },
        },
      },
    });

    const cutoff = new Date(Date.now() - EMAIL_COOLDOWN_MS);
    const frontendOrigin = this.config
      .get<string>('FRONTEND_URL', 'http://localhost:5173')
      .replace(/\/$/, '');

    for (const recipient of recipients) {
      if (recipient.lastNotifiedAt && recipient.lastNotifiedAt > cutoff) {
        continue;
      }

      const targetEmail = recipient.user?.email ?? recipient.guestEmail;
      if (!targetEmail) {
        continue;
      }

      if (
        recipient.user &&
        recipient.user.preferences?.emailNotifications === false
      ) {
        continue;
      }

      const recipientName = recipient.user?.firstName ?? recipient.guestName;
      const relativePath = params.resolveActionUrl({
        userId: recipient.userId,
        participantRole: recipient.participantRole,
      });
      const actionUrl = `${frontendOrigin}${relativePath.startsWith('/') ? relativePath : `/${relativePath}`}`;

      try {
        const template = buildNewMessageEmailTemplate({
          recipientName,
          contextLabel: params.contextLabel,
          actionUrl,
        });

        await this.emailService.sendTransactionalEmail({
          to: { email: targetEmail, name: recipientName ?? undefined },
          subject: template.subject,
          htmlContent: template.htmlContent,
          textContent: template.textContent,
        });

        await this.prisma.conversationParticipant.update({
          where: { id: recipient.id },
          data: { lastNotifiedAt: new Date() },
        });
      } catch (err) {
        this.logger.warn(
          `Failed to send new-message email notification for conversation ${params.conversationId}: ${
            err instanceof Error ? err.message : 'unknown error'
          }`,
        );
      }
    }
  }
}
