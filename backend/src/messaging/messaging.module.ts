import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { MediaModule } from '../media/media.module';
import { PrismaModule } from '../prisma/prisma.module';
import { MessagingNotificationService } from './messaging-notification.service';
import { MessagingGateway } from './messaging.gateway';
import { MessagingService } from './messaging.service';

@Module({
  imports: [PrismaModule, AuthModule, MediaModule, MailModule],
  providers: [MessagingService, MessagingGateway, MessagingNotificationService],
  exports: [MessagingService, MessagingGateway],
})
export class MessagingModule {}
