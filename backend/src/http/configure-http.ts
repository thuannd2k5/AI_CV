import type { NestExpressApplication } from '@nestjs/platform-express';

// 45,000 characters of CV, review, question and history can each need up to six JSON bytes.
export function configureHttp(app: NestExpressApplication) {
  app.setGlobalPrefix('api');
  app.useBodyParser('json', { limit: '288kb' });
}
