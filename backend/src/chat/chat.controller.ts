import { Body, Controller, Inject, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { once } from 'node:events';
import { AI_PROVIDER, type AiProvider } from '../ai/ai.provider.js';
import { providerApiFailure } from '../ai/provider-failure.js';
import { parseChatRequest } from './chat-request.js';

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
      const failure = providerApiFailure(
        error,
        'Chưa thể hoàn tất câu trả lời. Hãy thử lại.',
      );
      if (!response.headersSent) throw failure;

      response.end(JSON.stringify({ type: 'error', ...failure.body }) + '\n');
    } finally {
      response.off('close', disconnect);
    }
  }
}
