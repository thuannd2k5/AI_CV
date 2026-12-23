import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiFailure } from '../http/api-failure.js';
import { whileClientConnected } from '../http/client-signal.js';
import { ReviewService } from './review.service.js';

import { MAX_CV_TEXT_LENGTH } from '../cv/cv-text.js';

@Controller('review')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  review(
    @Body('cvText') cvText: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const text = typeof cvText === 'string' ? cvText.trim() : '';
    if (!text) {
      throw new ApiFailure(
        400,
        'INVALID_REVIEW_REQUEST',
        'Cần văn bản CV để tạo đánh giá.',
      );
    }

    if (text.length > MAX_CV_TEXT_LENGTH) {
      throw new ApiFailure(
        400,
        'CV_TEXT_TOO_LONG',
        'Văn bản CV vượt quá 20.000 ký tự. Hãy rút gọn CV rồi tải lại.',
      );
    }

    return whileClientConnected(response, (signal) =>
      this.reviewService.review(text, signal),
    );
  }
}
