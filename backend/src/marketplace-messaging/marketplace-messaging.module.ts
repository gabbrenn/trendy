import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { MessagingModule } from '../messaging/messaging.module';
import { PrismaModule } from '../prisma/prisma.module';
import {
  AdminMessagesController,
  CustomerMarketplaceMessagesController,
  GuestMarketplaceMessagesController,
  PublicStoreController,
  SellerMessagesController,
} from './marketplace-messaging.controller';
import { MarketplaceMessagingService } from './marketplace-messaging.service';

@Module({
  imports: [PrismaModule, AuthModule, MailModule, MessagingModule],
  controllers: [
    CustomerMarketplaceMessagesController,
    GuestMarketplaceMessagesController,
    SellerMessagesController,
    AdminMessagesController,
    PublicStoreController,
  ],
  providers: [MarketplaceMessagingService],
})
export class MarketplaceMessagingModule {}
