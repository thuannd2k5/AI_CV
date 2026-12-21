import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { MockReviewProvider } from '../src/review/mock-review.provider.js';
import { REVIEW_PROVIDER } from '../src/review/review.provider.js';

const endpoint = '/api/cv/extract';

function fixture(name: string) {
  return fileURLToPath(new URL(`fixtures/${name}`, import.meta.url));
}

describe('CV extraction API', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(REVIEW_PROVIDER)
      .useClass(MockReviewProvider)
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('extracts Vietnamese text from two pages and disables caching', async () => {
    const { body } = await request(app.getHttpServer())
      .post(endpoint)
      .attach('file', fixture('cv-mau.pdf'))
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(body.text).toContain('Nguyễn Minh An');
    expect(body.text).toContain(
      '\nDự án mẫu: xây API NestJS và giao diện React.',
    );
    expect(body.text).toContain(
      '\n\nKỹ năng: TypeScript, kiểm thử API và Git.',
    );
  });

  it('rejects a request without a file', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .expect(400)
      .expect(({ body }) => {
        expect(body.message).toContain('chọn một CV PDF');
      });
  });

  it('rejects plain text posing as a PDF', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .attach('file', Buffer.from('This is plain text.'), 'invalid.pdf')
      .expect(415);
  });

  it('rejects a PDF with a damaged document body', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .attach('file', Buffer.from('%PDF-1.7\nInvalid content\n'), 'corrupt.pdf')
      .expect(422)
      .expect(({ body }) => {
        expect(body.message).toContain('Không đọc được PDF');
      });
  });

  it.each([
    { name: 'cv-scan.pdf', message: 'không có lớp văn bản' },
    { name: 'cv-co-mat-khau.pdf', message: 'khóa bằng mật khẩu' },
  ])('returns a useful error for $name', async ({ name, message }) => {
    await request(app.getHttpServer())
      .post(endpoint)
      .attach('file', fixture(name))
      .expect(422)
      .expect(({ body }) => {
        expect(body.message).toContain(message);
      });
  });

  it('rejects uploads over 5 MiB', async () => {
    await request(app.getHttpServer())
      .post(endpoint)
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1), 'large.pdf')
      .expect(413);
  });
});
