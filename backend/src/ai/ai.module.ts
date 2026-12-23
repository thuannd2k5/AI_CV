import { GoogleGenAI } from '@google/genai';
import { Module } from '@nestjs/common';
import { AI_PROVIDER } from './ai.provider.js';
import { preserveRetryAfter } from './gemini-fetch.js';
import { GeminiProvider } from './gemini.provider.js';

@Module({
  providers: [
    {
      provide: AI_PROVIDER,
      useFactory: () => {
        const apiKey = process.env.GEMINI_API_KEY?.trim();
        const model = process.env.GEMINI_MODEL?.trim();
        if (!apiKey || !model) {
          throw new Error(
            'Thiếu cấu hình Gemini. Hãy đặt GEMINI_API_KEY và GEMINI_MODEL cho NestJS.',
          );
        }

        const ai = new GoogleGenAI({
          apiKey,
          vertexai: false,
          httpOptions: { fetch: preserveRetryAfter(fetch) },
        });
        return new GeminiProvider(ai.models, model);
      },
    },
  ],
  exports: [AI_PROVIDER],
})
export class AiModule {}
