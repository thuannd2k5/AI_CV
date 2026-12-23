import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { ChatModule } from './chat/chat.module.js';
import { CvModule } from './cv/cv.module.js';
import { ReviewModule } from './review/review.module.js';
import { ApiErrorFilter } from './http/api-error.filter.js';

@Module({
  imports: [CvModule, ReviewModule, ChatModule],
  controllers: [AppController],
  providers: [{ provide: APP_FILTER, useClass: ApiErrorFilter }],
})
export class AppModule {}
