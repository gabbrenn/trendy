import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MediaVisibility, type Media } from '@prisma/client';
import { createHash, randomUUID } from 'crypto';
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
const CLOUDINARY_PREFIX = 'cloudinary:';

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly uploadsRoot = resolve(process.cwd(), 'uploads');

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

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

    const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
    const id = randomUUID();
    const cloudinary = this.getCloudinaryConfig();

    if (cloudinary) {
      const uploaded = await this.uploadToCloudinary(
        cloudinary,
        file,
        safeFolder,
        id,
        ext,
      );

      return this.prisma.media.create({
        data: {
          id,
          uploadedById: userId,
          storageKey: `${CLOUDINARY_PREFIX}${uploaded.publicId}`,
          url: uploaded.secureUrl,
          mimeType: file.mimetype,
          sizeBytes: file.size,
          originalName: file.originalname?.slice(0, 255) || null,
          visibility,
        },
      });
    }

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
  ): Promise<{ media: Media; filePath?: string; externalUrl?: string }> {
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

    if (media.storageKey.startsWith(CLOUDINARY_PREFIX)) {
      return { media, externalUrl: media.url };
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

    if (media.storageKey.startsWith(CLOUDINARY_PREFIX)) {
      const publicId = media.storageKey.slice(CLOUDINARY_PREFIX.length);
      const cloudinary = this.getCloudinaryConfig();
      if (cloudinary && publicId) {
        await this.deleteFromCloudinary(cloudinary, publicId);
      }
    } else {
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
    }

    await this.prisma.media.delete({
      where: { id: media.id },
    });
  }

  private getCloudinaryConfig(): CloudinaryConfig | null {
    const cloudName =
      this.config.get<string>('CLOUD_NAME')?.trim() ||
      this.config.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey =
      this.config.get<string>('CLOUD_API_KEY')?.trim() ||
      this.config.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret =
      this.config.get<string>('CLOUD_API_SECRET_KEY')?.trim() ||
      this.config.get<string>('CLOUDINARY_API_SECRET')?.trim();

    if (!cloudName || !apiKey || !apiSecret) {
      return null;
    }

    return { cloudName, apiKey, apiSecret };
  }

  private signCloudinaryParams(
    params: Record<string, string>,
    apiSecret: string,
  ): string {
    const serialized = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');

    return createHash('sha1').update(`${serialized}${apiSecret}`).digest('hex');
  }

  private async uploadToCloudinary(
    cfg: CloudinaryConfig,
    file: UploadedImageFile,
    folder: string,
    id: string,
    ext: string,
  ): Promise<{ publicId: string; secureUrl: string }> {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const cloudinaryFolder = `trendy/${folder}`;
    const signature = this.signCloudinaryParams(
      {
        folder: cloudinaryFolder,
        public_id: id,
        timestamp,
      },
      cfg.apiSecret,
    );

    const formData = new FormData();
    formData.append(
      'file',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      file.originalname || `${id}.${ext}`,
    );
    formData.append('api_key', cfg.apiKey);
    formData.append('timestamp', timestamp);
    formData.append('folder', cloudinaryFolder);
    formData.append('public_id', id);
    formData.append('signature', signature);

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      this.logger.error(`Cloudinary upload request failed: ${msg}`);
      throw new InternalServerErrorException(
        'Unable to upload image to media storage.',
      );
    }

    const body = (await response.json().catch(() => null)) as {
      public_id?: string;
      secure_url?: string;
      error?: { message?: string };
    } | null;

    if (!response.ok || !body?.secure_url || !body?.public_id) {
      const reason = body?.error?.message || `HTTP ${response.status}`;
      this.logger.error(`Cloudinary upload rejected: ${reason}`);
      throw new InternalServerErrorException(
        'Image upload failed. Please try again.',
      );
    }

    return {
      publicId: body.public_id,
      secureUrl: body.secure_url,
    };
  }

  private async deleteFromCloudinary(
    cfg: CloudinaryConfig,
    publicId: string,
  ): Promise<void> {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = this.signCloudinaryParams(
      {
        public_id: publicId,
        timestamp,
      },
      cfg.apiSecret,
    );

    const formData = new FormData();
    formData.append('public_id', publicId);
    formData.append('api_key', cfg.apiKey);
    formData.append('timestamp', timestamp);
    formData.append('signature', signature);

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        this.logger.warn(
          `Cloudinary destroy returned HTTP ${res.status} for ${publicId}`,
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      this.logger.warn(`Cloudinary destroy failed for ${publicId}: ${msg}`);
    }
  }
}
