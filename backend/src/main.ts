import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import express from 'express';
import { accessSync, existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { configureHttp } from './http/configure-http.js';

async function bootstrap() {
  const localEnv = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(localEnv)) loadEnvFile(localEnv);

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureHttp(app);

  if (process.env.NODE_ENV === 'production') {
    const frontend = new URL('../../frontend/dist/', import.meta.url);
    accessSync(fileURLToPath(new URL('index.html', frontend)));
    const serveFrontend = express.static(fileURLToPath(frontend), {
      redirect: false,
    });
    const frontendMiddleware: express.RequestHandler = (
      request,
      response,
      next,
    ) => {
      if (/^\/api(?:\/|$)/i.test(request.path)) return next();
      serveFrontend(request, response, next);
    };
    app.use(frontendMiddleware);
  }

  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}
await bootstrap();
