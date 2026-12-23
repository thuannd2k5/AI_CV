import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { ChatModule } from './chat/chat.module.js';
import { CvModule } from './cv/cv.module.js';
import { ReviewModule } from './review/review.module.js';

@Module({
  imports: [CvModule, ReviewModule, ChatModule],
  controllers: [AppController],
})
export class AppModule {}
