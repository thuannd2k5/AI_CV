import { BadGatewayException, Inject, Injectable } from '@nestjs/common';
import { isCvReview, type CvReview } from './review-result.js';
import { REVIEW_PROVIDER, type ReviewProvider } from './review.provider.js';

@Injectable()
export class ReviewService {
  constructor(
    @Inject(REVIEW_PROVIDER) private readonly provider: ReviewProvider,
  ) {}

  async review(cvText: string): Promise<CvReview> {
    let result: unknown;
    try {
      result = await this.provider.generateReview(cvText);
    } catch {
      throw new BadGatewayException('Chưa thể tạo đánh giá CV. Hãy thử lại.');
    }

    if (!isCvReview(result)) {
      throw new BadGatewayException(
        'Bản đánh giá trả về chưa đủ các mục yêu cầu. Hãy thử lại.',
      );
    }

    return {
      verdict: result.verdict,
      strengths: result.strengths,
      fixes: result.fixes,
      rewrittenBullets: result.rewrittenBullets,
    };
  }
}
