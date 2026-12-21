import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { CvModule } from './cv/cv.module.js';

@Module({
  imports: [CvModule],
  controllers: [AppController],
})
export class AppModule {}
