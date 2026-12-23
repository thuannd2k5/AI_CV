import { GoogleGenAI } from '@google/genai';
import { GeminiProvider } from './gemini.provider.js';

describe('Gemini streaming deadline', () => {
  it('aborts the SDK when no new text arrives within the idle limit', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const firstChunk = new TextEncoder().encode(
        'data: {"candidates":[{"content":{"role":"model","parts":[{"text":"Phần đầu."}]}}]}\n\n',
      );
      const transport: typeof fetch = async (url, options) => {
        const { signal } = new Request(url, options);
        return new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(firstChunk);
              signal.addEventListener(
                'abort',
                () => controller.error(signal.reason),
                { once: true },
              );
            },
          }),
          { headers: { 'Content-Type': 'text/event-stream' } },
        );
      };
      const ai = new GoogleGenAI({
        apiKey: 'test-key',
        vertexai: false,
        httpOptions: { fetch: transport },
      });
      const provider = new GeminiProvider(ai.models, 'gemini-3.5-flash-lite');
      const replies = provider.streamReply(
        {
          cvText: 'CV giả lập',
          review: {
            verdict: 'CV có dự án',
            strengths: ['A', 'B', 'C'],
            fixes: ['A', 'B', 'C'],
            rewrittenBullets: ['A', 'B'],
          },
          question: 'Góp ý dự án này.',
          history: [],
        },
        new AbortController().signal,
      );

      expect(await replies.next()).toEqual({ value: 'Phần đầu.', done: false });
      const ended = expect(replies.next()).rejects.toMatchObject({
        reason: 'stream-idle',
      });
      await vi.advanceTimersByTimeAsync(18_000);
      await ended;
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
