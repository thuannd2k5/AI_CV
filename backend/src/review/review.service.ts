import { Inject, Injectable } from '@nestjs/common';
import { isCvReview, type CvReview } from './review-result.js';
import { AI_PROVIDER, type AiProvider } from '../ai/ai.provider.js';
import { providerApiFailure } from '../ai/provider-failure.js';
import { ApiFailure } from '../http/api-failure.js';

@Injectable()
export class ReviewService {
  constructor(@Inject(AI_PROVIDER) private readonly provider: AiProvider) {}

  async review(cvText: string, signal: AbortSignal): Promise<CvReview> {
    let result: unknown;
    try {
      result = await this.provider.generateReview(cvText, signal);
    } catch (error) {
      throw providerApiFailure(error, 'Chưa thể tạo đánh giá CV. Hãy thử lại.');
    }

    if (!isCvReview(result)) {
      throw new ApiFailure(
        502,
        'INVALID_REVIEW_RESPONSE',
        'Bản đánh giá trả về chưa đủ các mục yêu cầu. Hãy thử lại.',
        true,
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
