import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { MockReviewProvider } from '../src/review/mock-review.provider.js';
import {
  REVIEW_PROVIDER,
  type ReviewProvider,
} from '../src/review/review.provider.js';

const endpoint = '/api/review';

describe('CV review API', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(REVIEW_PROVIDER)
      .useClass(MockReviewProvider)
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('turns a PDF upload into a structured review without an AI key', async () => {
    const fixture = fileURLToPath(
      new URL('fixtures/cv-mau.pdf', import.meta.url),
    );
    const { body: extraction } = await request(app.getHttpServer())
      .post('/api/cv/extract')
      .attach('file', fixture)
      .expect(200);
    const provider = app.get<ReviewProvider>(REVIEW_PROVIDER);
    const generateReview = vi.spyOn(provider, 'generateReview');

    const { body } = await request(app.getHttpServer())
      .post(endpoint)
      .send({ cvText: extraction.text })
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(extraction.text).toContain('Nguyễn Minh An');
    expect(generateReview).toHaveBeenCalledWith(extraction.text);
    expect(body.verdict).toEqual(expect.any(String));
    expect(body.strengths).toHaveLength(3);
    expect(body.fixes).toHaveLength(3);
    expect(body.rewrittenBullets).toHaveLength(2);
  });

  it.each([
    {},
    { cvText: '   ' },
    { cvText: 12 },
    { cvText: 'a'.repeat(20_001) },
  ])('rejects invalid CV input %#', async (input) => {
    await request(app.getHttpServer()).post(endpoint).send(input).expect(400);
  });

  it('returns a recoverable error when the provider returns an incomplete review', async () => {
    const provider = app.get<ReviewProvider>(REVIEW_PROVIDER);
    vi.spyOn(provider, 'generateReview').mockResolvedValueOnce({
      verdict: 'Thiếu các mục khác',
    });

    const input = { cvText: 'CV mẫu có dự án NestJS.' };
    await request(app.getHttpServer())
      .post(endpoint)
      .send(input)
      .expect(502)
      .expect(({ body }) => {
        expect(body.message).toContain('chưa đủ các mục');
      });

    await request(app.getHttpServer()).post(endpoint).send(input).expect(200);
  });

  it('maps provider failures to a retryable message', async () => {
    const provider = app.get<ReviewProvider>(REVIEW_PROVIDER);
    vi.spyOn(provider, 'generateReview').mockRejectedValueOnce(
      new Error('Upstream error'),
    );

    await request(app.getHttpServer())
      .post(endpoint)
      .send({ cvText: 'CV mẫu có dự án NestJS.' })
      .expect(502)
      .expect(({ body }) => {
        expect(body.message).toBe('Chưa thể tạo đánh giá CV. Hãy thử lại.');
      });
  });
});
