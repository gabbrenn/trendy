import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaVisibility, type Media } from '@prisma/client';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';
import { PrismaService } from '../prisma/prisma.service';

export interface UploadedImageFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

@Injectable()
export class MediaService {
  private readonly uploadsRoot = resolve(process.cwd(), 'uploads');

  constructor(private readonly prisma: PrismaService) {}

  async uploadImage(
    userId: string,
    file: UploadedImageFile | undefined,
    folder: string,
    visibility: MediaVisibility = MediaVisibility.PUBLIC,
  ): Promise<Media> {
    if (!file || !file.buffer || file.size === 0) {
      throw new BadRequestException('Please select an image file to upload.');
    }

    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestException('Image file size must be 5 MB or less.');
    }

    const ext = ALLOWED_IMAGE_MIME_TYPES[file.mimetype];
    if (!ext) {
      throw new BadRequestException(
        'Only JPEG, PNG, and WebP images are supported.',
      );
    }

    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '');
    const id = randomUUID();
    const storageKey = `${safeFolder}/${id}.${ext}`;
    const absoluteDir = join(this.uploadsRoot, safeFolder);
    const absolutePath = join(this.uploadsRoot, storageKey);

    await fs.mkdir(absoluteDir, { recursive: true });
    await fs.writeFile(absolutePath, file.buffer);

    return this.prisma.media.create({
      data: {
        id,
        uploadedById: userId,
        storageKey,
        url: `/api/media/${id}`,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        originalName: file.originalname?.slice(0, 255) || null,
        visibility,
      },
    });
  }

  async getMediaForServing(
    mediaId: string,
    requesterUserId?: string,
  ): Promise<{ media: Media; filePath: string }> {
    const media = await this.prisma.media.findUnique({
      where: { id: mediaId },
    });

    if (!media) {
      throw new NotFoundException('Media file not found.');
    }

    if (
      media.visibility === MediaVisibility.PRIVATE &&
      media.uploadedById !== requesterUserId
    ) {
      throw new ForbiddenException(
        'You do not have access to this media file.',
      );
    }

    const filePath = resolve(this.uploadsRoot, media.storageKey);
    if (!filePath.startsWith(this.uploadsRoot)) {
      throw new BadRequestException('Invalid media storage path.');
    }

    try {
      await fs.access(filePath);
    } catch {
      throw new NotFoundException(
        'Media file could not be located on storage.',
      );
    }

    return { media, filePath };
  }

  async deleteMedia(mediaId: string, userId: string): Promise<void> {
    const media = await this.prisma.media.findFirst({
      where: { id: mediaId, uploadedById: userId },
    });

    if (!media) {
      return;
    }

    const filePath = resolve(this.uploadsRoot, media.storageKey);
    if (filePath.startsWith(this.uploadsRoot)) {
      try {
        await fs.unlink(filePath);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw err;
        }
      }
    }

    await this.prisma.media.delete({
      where: { id: media.id },
    });
  }
}
