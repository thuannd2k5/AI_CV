import { Module } from '@nestjs/common';
import { MockReviewProvider } from './mock-review.provider.js';
import { ReviewController } from './review.controller.js';
import { REVIEW_PROVIDER } from './review.provider.js';
import { ReviewService } from './review.service.js';

@Module({
  controllers: [ReviewController],
  providers: [
    ReviewService,
    { provide: REVIEW_PROVIDER, useClass: MockReviewProvider },
  ],
})
export class ReviewModule {}
