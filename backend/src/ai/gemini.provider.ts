import {
  ApiError,
  type GenerateContentResponse,
  type GoogleGenAI,
} from '@google/genai';
import { setTimeout as delay } from 'node:timers/promises';
import { CHAT_SYSTEM_INSTRUCTION, chatContents } from '../chat/chat-prompt.js';
import type { ChatRequest } from '../chat/chat-request.js';
import {
  REVIEW_SYSTEM_INSTRUCTION,
  reviewContents,
} from '../review/review-prompt.js';
import { REVIEW_JSON_SCHEMA } from '../review/review-result.js';
import { AiProviderError, type AiProvider } from './ai.provider.js';

const REVIEW_TIMEOUT_MS = 25_000;
const CHAT_TIMEOUT_MS = 45_000;
const STREAM_IDLE_MS = 18_000;
const UNAVAILABLE_RETRY_DELAY_MS = 1_000;
const vietnamDate = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function withCurrentDate(instruction: string): string {
  const today = vietnamDate.format(new Date());
  return [
    instruction,
    `Ngày hiện tại theo giờ Việt Nam là ${today} (ngày/tháng/năm). Dùng ngày này làm mốc khi đánh giá thời gian.`,
    'Nếu CV chỉ ghi tháng và năm, so sánh tới độ chính xác tháng. Chỉ gọi một mốc là tương lai khi mốc đó sau ngày hoặc tháng tham chiếu ở cùng độ chính xác. Nếu thiếu dữ kiện ngày tháng, hãy hỏi lại thay vì tự suy đoán.',
  ].join('\n');
}

function providerFailure(error: unknown, timeout: AbortSignal): unknown {
  const status = error instanceof ApiError ? error.status : undefined;
  if (timeout.aborted || status === 408 || status === 504) {
    return new AiProviderError('timeout');
  }
  if (status === 429) return new AiProviderError('rate-limit');
  if (status === 503) return new AiProviderError('unavailable');
  return error;
}

async function retryUnavailable<T>(
  signal: AbortSignal,
  request: () => Promise<T>,
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 503) throw error;
  }

  await delay(UNAVAILABLE_RETRY_DELAY_MS, undefined, { signal });
  signal.throwIfAborted();
  return request();
}

export class GeminiProvider implements AiProvider {
  constructor(
    private readonly models: Pick<
      GoogleGenAI['models'],
      'generateContent' | 'generateContentStream'
    >,
    private readonly model: string,
  ) {}

  async generateReview(cvText: string, signal: AbortSignal): Promise<unknown> {
    const timeout = AbortSignal.timeout(REVIEW_TIMEOUT_MS);
    const abortSignal = AbortSignal.any([signal, timeout]);
    const systemInstruction = withCurrentDate(REVIEW_SYSTEM_INSTRUCTION);
    let response: GenerateContentResponse;
    try {
      abortSignal.throwIfAborted();
      response = await retryUnavailable(abortSignal, () =>
        this.models.generateContent({
          model: this.model,
          contents: reviewContents(cvText),
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseJsonSchema: REVIEW_JSON_SCHEMA,
            abortSignal,
            httpOptions: { retryOptions: { attempts: 1 } },
          },
        }),
      );
    } catch (error) {
      if (signal.aborted) throw error;
      throw providerFailure(error, timeout);
    }

    const text = response.text;
    if (!text) return null;

    try {
      return JSON.parse(text) as unknown;
    } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
  }

  async *streamReply(
    input: ChatRequest,
    signal: AbortSignal,
  ): AsyncGenerator<string> {
    const timeout = AbortSignal.timeout(CHAT_TIMEOUT_MS);
    const idle = new AbortController();
    const abortSignal = AbortSignal.any([signal, timeout, idle.signal]);
    const systemInstruction = withCurrentDate(CHAT_SYSTEM_INSTRUCTION);
    const idleTimer = setTimeout(() => idle.abort(), STREAM_IDLE_MS);
    idleTimer.unref();
    try {
      abortSignal.throwIfAborted();
      const stream = await retryUnavailable(abortSignal, () =>
        this.models.generateContentStream({
          model: this.model,
          contents: chatContents(input),
          config: {
            systemInstruction,
            maxOutputTokens: 1024,
            abortSignal,
            httpOptions: { retryOptions: { attempts: 1 } },
          },
        }),
      );

      let completed = false;
      for await (const chunk of stream) {
        abortSignal.throwIfAborted();
        const text = chunk.text;
        if (text) {
          idleTimer.refresh();
          yield text;
        }

        const finish = chunk.candidates?.[0]?.finishReason;
        if (finish === 'STOP') completed = true;
        if (
          finish &&
          finish !== 'STOP' &&
          finish !== 'FINISH_REASON_UNSPECIFIED'
        ) {
          throw new Error('Gemini did not complete the reply.');
        }
      }
      abortSignal.throwIfAborted();
      if (!completed)
        throw new Error('Gemini closed the stream before completion.');
    } catch (error) {
      if (signal.aborted) throw error;
      if (idle.signal.aborted) throw new AiProviderError('stream-idle');
      throw providerFailure(error, timeout);
    } finally {
      clearTimeout(idleTimer);
    }
  }
}
