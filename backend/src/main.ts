import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { AppModule } from './app.module.js';
import { configureHttp } from './http/configure-http.js';

async function bootstrap() {
  const localEnv = fileURLToPath(new URL('../.env', import.meta.url));
  if (existsSync(localEnv)) loadEnvFile(localEnv);

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureHttp(app);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
