import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { CvModule } from './cv/cv.module.js';
import { ReviewModule } from './review/review.module.js';

@Module({
  imports: [CvModule, ReviewModule],
  controllers: [AppController],
})
export class AppModule {}
