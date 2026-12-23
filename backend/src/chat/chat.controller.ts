import {
  Body,
  Controller,
  HttpException,
  Inject,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { once } from 'node:events';
import {
  AI_PROVIDER,
  AiProviderError,
  type AiProvider,
} from '../ai/ai.provider.js';
import { parseChatRequest } from './chat-request.js';

function streamError(error: unknown) {
  if (error instanceof AiProviderError) {
    if (error.reason === 'timeout') {
      return {
        status: 504,
        code: 'PROVIDER_TIMEOUT',
        message: 'Gemini phản hồi quá chậm. Hãy thử lại.',
      };
    }
    return {
      status: 429,
      code: 'PROVIDER_RATE_LIMIT',
      message: 'Gemini đang giới hạn lượt gọi. Hãy đợi rồi thử lại.',
    };
  }

  return {
    status: 502,
    code: 'PROVIDER_ERROR',
    message: 'Chưa thể hoàn tất câu trả lời. Hãy thử lại.',
  };
}

@Controller('chat')
export class ChatController {
  constructor(@Inject(AI_PROVIDER) private readonly provider: AiProvider) {}

  @Post('stream')
  async stream(@Body() body: unknown, @Res() response: Response) {
    const input = parseChatRequest(body);
    const controller = new AbortController();
    const disconnect = () => controller.abort();
    response.once('close', disconnect);
    if (response.destroyed) disconnect();

    try {
      if (controller.signal.aborted) return;
      for await (const text of this.provider.streamReply(
        input,
        controller.signal,
      )) {
        if (controller.signal.aborted) return;
        if (!response.headersSent) {
          response.status(200).set({
            'Content-Type': 'application/x-ndjson; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Accel-Buffering': 'no',
          });
        }

        if (!response.write(JSON.stringify({ type: 'delta', text }) + '\n')) {
          await once(response, 'drain', { signal: controller.signal });
        }
      }

      if (controller.signal.aborted) return;
      if (!response.headersSent)
        throw new Error('Provider returned an empty reply.');
      response.end(JSON.stringify({ type: 'done' }) + '\n');
    } catch (error) {
      if (controller.signal.aborted || response.destroyed) return;
      const { status, code, message } = streamError(error);
      const failure = { code, message, retryable: true };
      if (!response.headersSent) {
        response.set('Cache-Control', 'no-store');
        throw new HttpException(failure, status);
      }

      response.end(JSON.stringify({ type: 'error', ...failure }) + '\n');
    } finally {
      response.off('close', disconnect);
    }
  }
}
