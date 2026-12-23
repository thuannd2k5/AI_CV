import {
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { ApiFailure } from '../http/api-failure.js';
import { whileClientConnected } from '../http/client-signal.js';
import { CvService } from './cv.service.js';

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024;

@Controller('cv')
export class CvController {
  constructor(private readonly cvService: CvService) {}

  @Post('extract')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_PDF_SIZE_BYTES + 1, files: 1, fields: 0 },
    }),
  )
  extract(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!file) {
      throw new ApiFailure(400, 'PDF_REQUIRED', 'Vui lòng chọn một CV PDF.');
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      throw new ApiFailure(
        413,
        'PDF_TOO_LARGE',
        'PDF vượt quá giới hạn 5 MiB.',
      );
    }

    return whileClientConnected(response, async (signal) => ({
      text: await this.cvService.extractText(file.buffer, signal),
    }));
  }
}
