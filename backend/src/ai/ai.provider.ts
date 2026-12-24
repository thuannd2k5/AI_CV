import type { ChatRequest } from '../chat/chat-request.js';

export const AI_PROVIDER = Symbol('AI_PROVIDER');

export interface AiProvider {
  generateReview(cvText: string, signal: AbortSignal): Promise<unknown>;
  streamReply(input: ChatRequest, signal: AbortSignal): AsyncIterable<string>;
}

export class AiProviderError extends Error {
  constructor(
    readonly reason: 'rate-limit' | 'timeout' | 'stream-idle' | 'unavailable',
    readonly retryAfterSeconds?: number,
  ) {
    super(reason);
  }
}
