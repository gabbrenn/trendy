import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get(':id')
  async serveMedia(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile | void> {
    const { media, filePath, externalUrl } =
      await this.mediaService.getMediaForServing(id);

    if (externalUrl) {
      res.redirect(externalUrl);
      return;
    }

    res.set({
      'Content-Type': media.mimeType,
      'Cache-Control': 'public, max-age=86400',
    });
    return new StreamableFile(createReadStream(filePath!));
  }
}
