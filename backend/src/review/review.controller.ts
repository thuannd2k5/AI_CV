import {
  BadRequestException,
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { ReviewService } from './review.service.js';

import { MAX_CV_TEXT_LENGTH } from '../cv/cv-text.js';

@Controller('review')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  review(@Body('cvText') cvText: unknown) {
    if (typeof cvText !== 'string') {
      throw new BadRequestException('Cần văn bản CV để tạo đánh giá.');
    }

    const text = cvText.trim();
    if (!text) {
      throw new BadRequestException('Cần văn bản CV để tạo đánh giá.');
    }

    if (text.length > MAX_CV_TEXT_LENGTH) {
      throw new BadRequestException(
        'Văn bản CV vượt quá 20.000 ký tự. Hãy rút gọn CV rồi tải lại.',
      );
    }

    return this.reviewService.review(text);
  }
}
