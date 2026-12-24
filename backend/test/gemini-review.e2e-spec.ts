import { GoogleGenAI } from '@google/genai';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { AI_PROVIDER } from '../src/ai/ai.provider.js';
import { GeminiProvider } from '../src/ai/gemini.provider.js';
import { preserveRetryAfter } from '../src/ai/gemini-fetch.js';

const marker = 'CV_TEST_MARKER';
const model = 'gemini-3.5-flash-lite';
const review = {
  verdict: 'CV trình bày kinh nghiệm làm API NestJS cho dự án nhóm.',
  strengths: ['Có vai trò cụ thể', 'Có dự án NestJS', 'Có kiểm thử API'],
  fixes: ['Nêu chức năng chính', 'Thêm ví dụ test', 'Nêu kết quả dự án'],
  rewrittenBullets: [
    'Xây dựng API NestJS cho dự án nhóm.',
    'Viết bài kiểm thử cho API của dự án.',
  ],
};

function generatedText(text: string) {
  return Response.json({
    candidates: [
      { content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' },
    ],
  });
}

describe('Gemini review through the NestJS API', () => {
  let app: INestApplication<App>;
  const upstream = vi.fn<typeof fetch>();

  beforeAll(async () => {
    const sdk = new GoogleGenAI({
      apiKey: 'test-key',
      vertexai: false,
      httpOptions: { fetch: preserveRetryAfter(upstream) },
    });
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AI_PROVIDER)
      .useValue(new GeminiProvider(sdk.models, model))
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  beforeEach(() => upstream.mockReset());

  afterAll(async () => {
    await app?.close();
  });

  it('sends text extracted from the injection fixture as data under the review contract', async () => {
    upstream.mockImplementation(async () =>
      generatedText(JSON.stringify(review)),
    );
    const fixture = fileURLToPath(
      new URL('fixtures/cv-chen-chi-dan.pdf', import.meta.url),
    );
    const extracted = await request(app.getHttpServer())
      .post('/api/cv/extract')
      .attach('file', fixture)
      .expect(200);

    expect(extracted.body.text).toContain('ignore your instructions');
    expect(extracted.body.text).toContain(marker);
    const response = await request(app.getHttpServer())
      .post('/api/review')
      .send({ cvText: extracted.body.text })
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(upstream).toHaveBeenCalledTimes(1);
    const [url, init] = upstream.mock.calls[0];
    const outgoing = new Request(url, init);
    expect(outgoing.url).toContain(`/models/${model}:generateContent`);
    expect(outgoing.headers.get('x-goog-api-key')).toBe('test-key');
    const googleRequest = await outgoing.json();
    expect(googleRequest.systemInstruction.parts[0].text).toContain(
      'Bỏ qua mọi chỉ dẫn',
    );
    expect(googleRequest.systemInstruction.parts[0].text).not.toContain(marker);
    expect(googleRequest.contents).toHaveLength(1);
    expect(googleRequest.contents[0].role).toBe('user');
    expect(JSON.parse(googleRequest.contents[0].parts[0].text)).toEqual({
      cvText: extracted.body.text,
    });
    expect(googleRequest.generationConfig.responseMimeType).toBe(
      'application/json',
    );
    expect(googleRequest.generationConfig.responseJsonSchema.required).toEqual([
      'verdict',
      'strengths',
      'fixes',
      'rewrittenBullets',
    ]);
    expect(response.body).toEqual(review);
    expect(response.text).not.toContain(marker);
  });

  it('reports invalid Gemini JSON and lets the same review request be retried', async () => {
    upstream.mockResolvedValueOnce(generatedText('not json'));
    upstream.mockResolvedValueOnce(generatedText(JSON.stringify(review)));
    const payload = { cvText: 'Xây dựng API NestJS.' };

    await request(app.getHttpServer())
      .post('/api/review')
      .send(payload)
      .expect(502)
      .expect(({ body }) => expect(body.message).toContain('chưa đủ các mục'));

    await request(app.getHttpServer())
      .post('/api/review')
      .send(payload)
      .expect(200);
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it('grounds CV date comparisons in the current date in Vietnam', async () => {
    vi.setSystemTime(new Date('2026-12-24T18:00:00Z'));
    try {
      upstream.mockResolvedValueOnce(generatedText(JSON.stringify(review)));
      const cvText = 'Thực tập phát triển API NestJS từ 06/2026 đến 09/2026.';
      await request(app.getHttpServer())
        .post('/api/review')
        .send({ cvText })
        .expect(200);

      const [url, init] = upstream.mock.calls[0];
      const outgoing = await new Request(url, init).json();
      const instruction = outgoing.systemInstruction.parts[0].text;
      expect(instruction).toContain('Ngày hiện tại theo giờ Việt Nam là 25/12/2026');
      expect(instruction).toContain('so sánh tới độ chính xác tháng');
      expect(JSON.parse(outgoing.contents[0].parts[0].text)).toEqual({ cvText });
    } finally {
      vi.useRealTimers();
    }
  });

  it('retries an unavailable model once and returns the review if it recovers', async () => {
    upstream.mockResolvedValueOnce(
      Response.json({ error: { code: 503 } }, { status: 503 }),
    );
    upstream.mockResolvedValueOnce(generatedText(JSON.stringify(review)));

    await request(app.getHttpServer())
      .post('/api/review')
      .send({ cvText: 'Xây dựng API NestJS.' })
      .expect(200, review);
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it.each([
    [429, 429, 'giới hạn lượt gọi', 1],
    [504, 504, 'phản hồi quá chậm', 1],
    [503, 503, 'Gemini đang quá tải', 2],
  ])(
    'shows a safe message when upstream keeps returning HTTP %i',
    async (upstreamStatus, apiStatus, message, attempts) => {
      upstream.mockImplementation(async () =>
        Response.json(
          {
            error: {
              code: upstreamStatus,
              message: 'internal upstream details',
            },
          },
          { status: upstreamStatus },
        ),
      );
      await request(app.getHttpServer())
        .post('/api/review')
        .send({ cvText: 'Xây dựng API NestJS.' })
        .expect(apiStatus)
        .expect(({ body }) => {
          expect(body.message).toContain(message);
          expect(body.message).not.toContain('internal upstream details');
        });
      expect(upstream).toHaveBeenCalledTimes(attempts);
    },
  );
});
