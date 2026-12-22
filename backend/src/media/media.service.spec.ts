import { ConfigService } from '@nestjs/config';
import { MediaVisibility } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { MediaService } from './media.service';

describe('MediaService (Cloudinary)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('uploads product images to Cloudinary and persists the secure URL', async () => {
    const createMock = jest.fn().mockImplementation(({ data }) =>
      Promise.resolve({
        ...data,
        createdAt: new Date(),
      }),
    );
    const prisma = {
      media: {
        create: createMock,
      },
    } as unknown as PrismaService;

    const config = {
      get: (key: string) => {
        if (key === 'CLOUD_NAME') return 'demo-cloud';
        if (key === 'CLOUD_API_KEY') return '123456';
        if (key === 'CLOUD_API_SECRET_KEY') return 'secret-key';
        return undefined;
      },
    } as unknown as ConfigService;

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        public_id: 'trendy/products/test-id',
        secure_url:
          'https://res.cloudinary.com/demo-cloud/image/upload/v1/trendy/products/test-id.jpg',
      }),
    }) as unknown as typeof fetch;

    const service = new MediaService(prisma, config);
    const result = await service.uploadImage(
      'user-1',
      {
        originalname: 'product.jpg',
        mimetype: 'image/jpeg',
        size: 1024,
        buffer: Buffer.from('fake-jpeg-data'),
      },
      'products',
      MediaVisibility.PUBLIC,
    );

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.cloudinary.com/v1_1/demo-cloud/image/upload',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(result.storageKey).toBe('cloudinary:trendy/products/test-id');
    expect(result.url).toBe(
      'https://res.cloudinary.com/demo-cloud/image/upload/v1/trendy/products/test-id.jpg',
    );
  });

  it('deletes Cloudinary-backed media via destroy endpoint', async () => {
    const deleteMock = jest.fn().mockResolvedValue({});
    const prisma = {
      media: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'media-1',
          uploadedById: 'user-1',
          storageKey: 'cloudinary:trendy/products/test-id',
        }),
        delete: deleteMock,
      },
    } as unknown as PrismaService;

    const config = {
      get: (key: string) => {
        if (key === 'CLOUD_NAME') return 'demo-cloud';
        if (key === 'CLOUD_API_KEY') return '123456';
        if (key === 'CLOUD_API_SECRET_KEY') return 'secret-key';
        return undefined;
      },
    } as unknown as ConfigService;

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ result: 'ok' }),
    }) as unknown as typeof fetch;

    const service = new MediaService(prisma, config);
    await service.deleteMedia('media-1', 'user-1');

    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.cloudinary.com/v1_1/demo-cloud/image/destroy',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(deleteMock).toHaveBeenCalledWith({ where: { id: 'media-1' } });
  });
});
