import {
  BadRequestException,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  PayloadTooLargeException,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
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
  async extract(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn một CV PDF.');
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      throw new PayloadTooLargeException('PDF vượt quá giới hạn 5 MiB.');
    }

    return { text: await this.cvService.extractText(file.buffer) };
  }
}
