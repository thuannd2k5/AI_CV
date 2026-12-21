import { Module } from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';
import { GeminiReviewProvider } from './gemini-review.provider.js';
import { ReviewController } from './review.controller.js';
import { REVIEW_PROVIDER } from './review.provider.js';
import { ReviewService } from './review.service.js';

@Module({
  controllers: [ReviewController],
  providers: [
    ReviewService,
    {
      provide: REVIEW_PROVIDER,
      useFactory: () => {
        const apiKey = process.env.GEMINI_API_KEY?.trim();
        const model = process.env.GEMINI_MODEL?.trim();
        if (!apiKey || !model) {
          throw new Error(
            'Thiếu cấu hình Gemini. Hãy đặt GEMINI_API_KEY và GEMINI_MODEL cho NestJS.',
          );
        }

        const ai = new GoogleGenAI({ apiKey, vertexai: false });
        return new GeminiReviewProvider(ai.models, model);
      },
    },
  ],
})
export class ReviewModule {}
