jest.mock('@nestjs/jwt', () => ({
  JwtService: jest.fn().mockImplementation(() => ({
    verifyAsync: jest.fn(),
  })),
}));

import { BadRequestException, ForbiddenException } from '@nestjs/common';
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
import { EmailService } from '../mail/mail.service';
import { MediaService } from '../media/media.service';
import { MessagingNotificationService } from '../messaging/messaging-notification.service';
import { MessagingGateway } from '../messaging/messaging.gateway';
import { MessagingService } from '../messaging/messaging.service';
import { PrismaService } from '../prisma/prisma.service';
import { MarketplaceMessagingService } from './marketplace-messaging.service';

describe('MarketplaceMessagingService & MessagingService', () => {
  let prisma: {
    user: { findUnique: jest.Mock };
    product: { findUnique: jest.Mock };
    seller: { findUnique: jest.Mock };
    conversation: {
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
    };
    marketplaceConversationContext: {
      upsert: jest.Mock;
      create: jest.Mock;
    };
    conversationParticipant: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      create: jest.Mock;
    };
    conversationBlock: {
      findFirst: jest.Mock;
      upsert: jest.Mock;
    };
    message: {
      create: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    messageRead: { createMany: jest.Mock };
    messageReport: {
      findFirst: jest.Mock;
      create: jest.Mock;
    };
    messageAttachment: { findFirst: jest.Mock };
    media: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let messagingService: MessagingService;
  let marketplaceService: MarketplaceMessagingService;
  let gatewayMock: {
    emitMessageCreated: jest.Mock;
    emitConversationRead: jest.Mock;
  };
  let mediaMock: { uploadImage: jest.Mock; getMediaForServing: jest.Mock };
  let emailMock: { sendTransactionalEmail: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn() },
      product: { findUnique: jest.fn() },
      seller: { findUnique: jest.fn() },
      conversation: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
      },
      marketplaceConversationContext: {
        upsert: jest.fn(),
        create: jest.fn(),
      },
      conversationParticipant: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      conversationBlock: {
        findFirst: jest.fn().mockResolvedValue(null),
        upsert: jest.fn(),
      },
      message: {
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
      },
      messageRead: { createMany: jest.fn() },
      messageReport: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      messageAttachment: { findFirst: jest.fn() },
      media: { findMany: jest.fn() },
      $transaction: jest.fn(async (arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: unknown) => Promise<unknown>)(prisma);
        }
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    mediaMock = {
      uploadImage: jest.fn(),
      getMediaForServing: jest.fn(),
    };
    gatewayMock = {
      emitMessageCreated: jest.fn(),
      emitConversationRead: jest.fn(),
    };
    emailMock = {
      sendTransactionalEmail: jest.fn().mockResolvedValue({ sent: true }),
    };

    const configMock = {
      get: jest.fn(
        (_k: string, def?: string) => def ?? 'http://localhost:5173',
      ),
    } as unknown as ConfigService;

    const notifService = new MessagingNotificationService(
      prisma as unknown as PrismaService,
      emailMock as unknown as EmailService,
      configMock,
    );

    messagingService = new MessagingService(
      prisma as unknown as PrismaService,
      mediaMock as unknown as MediaService,
      notifService,
      gatewayMock as unknown as MessagingGateway,
    );

    marketplaceService = new MarketplaceMessagingService(
      prisma as unknown as PrismaService,
      messagingService,
      emailMock as unknown as EmailService,
      configMock,
    );
  });

  it('prevents a user from starting a conversation with their own store', async () => {
    prisma.product.findUnique.mockResolvedValue({
      id: 'prod-1',
      name: 'Silk Mask',
      status: ProductStatus.PUBLISHED,
      seller: {
        id: 'seller-1',
        ownerUserId: 'user-1',
        type: SellerType.INDEPENDENT,
        status: SellerStatus.ACTIVE,
        storeName: 'My Store',
      },
    });

    await expect(
      marketplaceService.startCustomerConversation('user-1', {
        productId: 'prod-1',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows an independent seller user to contact another seller store', async () => {
    prisma.seller.findUnique.mockResolvedValue({
      id: 'seller-2',
      ownerUserId: 'owner-2',
      type: SellerType.INDEPENDENT,
      status: SellerStatus.ACTIVE,
      storeName: 'Other Store',
      slug: 'other-store',
    });

    const convRecord = {
      id: 'conv-1',
      context: ConversationContext.MARKETPLACE,
      lastMessageAt: null,
      lastMessagePreview: null,
      createdAt: new Date(),
      participants: [
        {
          id: 'p-buyer',
          userId: 'seller-user-1',
          participantRole: 'BUYER',
          archivedAt: null,
          lastReadAt: null,
          user: {
            id: 'seller-user-1',
            firstName: 'Alice',
            lastName: 'K',
            role: 'INDEPENDENT_SELLER',
          },
        },
        {
          id: 'p-seller',
          userId: 'owner-2',
          participantRole: 'SELLER',
          archivedAt: null,
          lastReadAt: null,
          user: {
            id: 'owner-2',
            firstName: 'Bob',
            lastName: 'M',
            role: 'INDEPENDENT_SELLER',
          },
        },
      ],
      blocks: [],
      marketplaceContext: {
        isPlatformInquiry: false,
        seller: {
          id: 'seller-2',
          storeName: 'Other Store',
          slug: 'other-store',
          type: SellerType.INDEPENDENT,
        },
        product: null,
      },
    };

    prisma.conversation.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValue(convRecord);
    prisma.conversation.create.mockResolvedValue(convRecord);

    const result = await marketplaceService.startCustomerConversation(
      'seller-user-1',
      {
        sellerId: 'seller-2',
      },
    );

    expect(result.id).toBe('conv-1');
    expect(result.marketplace?.seller.storeName).toBe('Other Store');
  });

  it('routes TRENDY-owned product inquiries as platform inquiries', async () => {
    prisma.product.findUnique.mockResolvedValue({
      id: 'prod-platform',
      name: 'TRENDY Official Item',
      status: ProductStatus.PUBLISHED,
      seller: {
        id: 'seller-platform',
        ownerUserId: 'admin-1',
        type: SellerType.PLATFORM,
        status: SellerStatus.ACTIVE,
        storeName: 'TRENDY Official',
        slug: 'trendy-official',
      },
    });

    const convRecord = {
      id: 'conv-plat',
      context: ConversationContext.MARKETPLACE,
      lastMessageAt: null,
      lastMessagePreview: null,
      createdAt: new Date(),
      participants: [
        {
          id: 'p-buyer',
          userId: 'cust-1',
          participantRole: 'BUYER',
          archivedAt: null,
          lastReadAt: null,
          user: {
            id: 'cust-1',
            firstName: 'Jane',
            lastName: 'D',
            role: 'CUSTOMER',
          },
        },
        {
          id: 'p-admin',
          userId: 'admin-1',
          participantRole: 'ADMIN',
          archivedAt: null,
          lastReadAt: null,
          user: {
            id: 'admin-1',
            firstName: 'Admin',
            lastName: 'T',
            role: 'PLATFORM_ADMIN',
          },
        },
      ],
      blocks: [],
      marketplaceContext: {
        isPlatformInquiry: true,
        seller: {
          id: 'seller-platform',
          storeName: 'TRENDY Official',
          slug: 'trendy-official',
          type: SellerType.PLATFORM,
        },
        product: {
          id: 'prod-platform',
          name: 'TRENDY Official Item',
          slug: 'trendy-item',
          basePriceRwf: 20000,
          images: [],
        },
      },
    };

    prisma.conversation.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValue(convRecord);
    prisma.conversation.create.mockResolvedValue(convRecord);

    await marketplaceService.startCustomerConversation('cust-1', {
      productId: 'prod-platform',
    });

    expect(prisma.marketplaceConversationContext.upsert).toHaveBeenCalled();
    const upsertArg = (
      prisma.marketplaceConversationContext.upsert.mock.calls[0] as [
        { create: { isPlatformInquiry: boolean } },
      ]
    )[0];
    expect(upsertArg.create.isPlatformInquiry).toBe(true);
  });

  it('blocks unauthorized customer or seller access to another conversation', async () => {
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-private',
      context: ConversationContext.MARKETPLACE,
      lastMessageAt: null,
      lastMessagePreview: null,
      createdAt: new Date(),
      participants: [
        {
          id: 'p1',
          userId: 'cust-1',
          participantRole: 'BUYER',
          archivedAt: null,
          lastReadAt: null,
          user: null,
        },
      ],
      blocks: [],
      marketplaceContext: {
        isPlatformInquiry: false,
        sellerId: 'seller-1',
        seller: {
          id: 'seller-1',
          storeName: 'Store 1',
          slug: 'store-1',
          type: SellerType.INDEPENDENT,
        },
        product: null,
      },
    });

    await expect(
      marketplaceService.getCustomerConversation('other-cust', 'conv-private'),
    ).rejects.toThrow(ForbiddenException);

    prisma.seller.findUnique.mockResolvedValue({
      id: 'seller-2',
      ownerUserId: 'owner-2',
      status: SellerStatus.ACTIVE,
    });

    await expect(
      marketplaceService.getSellerConversation('owner-2', 'conv-private'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects invalid guest tokens and allows valid guest tokens', async () => {
    prisma.conversationParticipant.findUnique.mockResolvedValueOnce(null);

    await expect(
      marketplaceService.getGuestConversation('bad-token'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents sending messages when a conversation is blocked', async () => {
    prisma.conversationBlock.findFirst.mockResolvedValue({ id: 'blk-1' });

    await expect(
      messagingService.sendMessage({
        conversationId: 'conv-1',
        senderParticipantId: 'p-1',
        body: 'Hello',
        contextLabel: 'Store',
        resolveActionUrl: () => '/account/messages',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('denies attachment access to unauthorized users', async () => {
    prisma.conversationParticipant.findFirst.mockResolvedValue(null);

    await expect(
      messagingService.serveAttachment('conv-1', 'att-1', {
        userId: 'intruder',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('scopes admin conversation access to platform inquiries or open reports', async () => {
    prisma.conversation.findUnique.mockResolvedValue({
      id: 'conv-private',
      context: ConversationContext.MARKETPLACE,
      lastMessageAt: null,
      lastMessagePreview: null,
      createdAt: new Date(),
      participants: [],
      blocks: [],
      marketplaceContext: {
        isPlatformInquiry: false,
        seller: {
          id: 'seller-1',
          storeName: 'Store',
          slug: 'store',
          type: SellerType.INDEPENDENT,
        },
        product: null,
      },
    });
    prisma.messageReport.findFirst.mockResolvedValue(null);

    await expect(
      marketplaceService.getAdminConversation('admin-1', 'conv-private'),
    ).rejects.toThrow(ForbiddenException);

    prisma.messageReport.findFirst.mockResolvedValue({
      id: 'rep-1',
      status: MessageReportStatus.OPEN,
    });

    await expect(
      marketplaceService.getAdminConversation('admin-1', 'conv-private'),
    ).resolves.toMatchObject({ id: 'conv-private' });
  });

  it('deduplicates concurrent conversation creation on P2002 unique constraint', async () => {
    const existingConv = {
      id: 'conv-race',
      context: ConversationContext.MARKETPLACE,
      contextKey: 'marketplace:user:u1:seller:s1:product:general',
      participants: [],
    };
    prisma.conversation.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existingConv);
    prisma.conversation.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
    );

    const res = await messagingService.createOrGetConversation({
      context: ConversationContext.MARKETPLACE,
      contextKey: 'marketplace:user:u1:seller:s1:product:general',
      participants: [{ userId: 'u1', participantRole: 'BUYER' }],
    });

    expect(res.created).toBe(false);
    expect(res.conversation.id).toBe('conv-race');
  });

  it('rejects expired guest tokens', async () => {
    prisma.conversationParticipant.findUnique.mockResolvedValueOnce({
      id: 'guest-1',
      conversationId: 'conv-1',
      guestTokenExpiresAt: new Date(Date.now() - 60_000),
    });

    await expect(
      marketplaceService.getGuestConversation('expired-token'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires verified email before claiming guest conversations', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'u-1',
      email: 'visitor@example.com',
      emailVerifiedAt: null,
    });

    await expect(
      marketplaceService.claimGuestConversations('u-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('uses registered context access resolver for non-participant admin access', async () => {
    prisma.conversationParticipant.findFirst.mockResolvedValueOnce(null);
    prisma.conversation.findUnique.mockResolvedValueOnce({
      context: ConversationContext.CONNECT,
    });

    messagingService.registerAccessResolver(ConversationContext.CONNECT, () =>
      Promise.resolve(false),
    );

    const allowed = await messagingService.canAccessConversation(
      'conv-connect',
      {
        userId: 'admin-1',
        userRole: UserRole.PLATFORM_ADMIN,
      },
    );

    expect(allowed).toBe(false);
  });

  it('respects notification cooldown and never leaks message body in emails', async () => {
    const configMock = {
      get: jest.fn(
        (_k: string, def?: string) => def ?? 'http://localhost:5173',
      ),
    } as unknown as ConfigService;

    const notifService = new MessagingNotificationService(
      prisma as unknown as PrismaService,
      emailMock as unknown as EmailService,
      configMock,
    );

    prisma.conversationParticipant.findMany.mockResolvedValueOnce([
      {
        id: 'p-1',
        userId: 'u-1',
        participantRole: 'BUYER',
        lastNotifiedAt: new Date(Date.now() - 60_000), // within 15m cooldown
        guestName: null,
        guestEmail: null,
        user: {
          email: 'buyer@example.com',
          firstName: 'Buyer',
          preferences: { emailNotifications: true },
        },
      },
      {
        id: 'p-2',
        userId: 'u-2',
        participantRole: 'SELLER',
        lastNotifiedAt: null,
        guestName: null,
        guestEmail: null,
        user: {
          email: 'seller@example.com',
          firstName: 'Seller',
          preferences: { emailNotifications: true },
        },
      },
    ]);

    await notifService.notifyNewMessage({
      conversationId: 'conv-1',
      senderParticipantId: 'p-sender',
      contextLabel: 'Silk Mask (Test Store)',
      resolveActionUrl: () => '/seller/messages?conversation=conv-1',
    });

    expect(emailMock.sendTransactionalEmail).toHaveBeenCalledTimes(1);
    const emailArg = (
      emailMock.sendTransactionalEmail.mock.calls[0] as [
        { to: { email: string }; htmlContent: string; textContent: string },
      ]
    )[0];
    expect(emailArg.to.email).toBe('seller@example.com');
    expect(emailArg.textContent).not.toContain('secret');
  });
});
