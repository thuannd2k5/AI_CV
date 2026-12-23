import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { ReviewController } from './review.controller.js';
import { ReviewService } from './review.service.js';

@Module({
  imports: [AiModule],
  controllers: [ReviewController],
  providers: [ReviewService],
})
export class ReviewModule {}
