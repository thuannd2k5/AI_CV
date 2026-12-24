import { ApiFailure } from '../http/api-failure.js';
import { AiProviderError } from './ai.provider.js';

export function providerApiFailure(error: unknown, fallback: string) {
  if (error instanceof AiProviderError) {
    switch (error.reason) {
      case 'timeout':
        return new ApiFailure(
          504,
          'PROVIDER_TIMEOUT',
          'Gemini phản hồi quá chậm. Hãy thử lại.',
          true,
        );
      case 'stream-idle':
        return new ApiFailure(
          504,
          'PROVIDER_STREAM_IDLE',
          'Gemini ngừng gửi dữ liệu. Hãy thử lại câu hỏi này.',
          true,
        );
      case 'rate-limit':
        return new ApiFailure(
          429,
          'PROVIDER_RATE_LIMIT',
          'Gemini đang giới hạn lượt gọi. Hãy đợi rồi thử lại.',
          true,
          error.retryAfterSeconds,
        );
      case 'unavailable':
        return new ApiFailure(
          503,
          'PROVIDER_UNAVAILABLE',
          'Gemini đang quá tải. Hãy đợi một chút rồi thử lại.',
          true,
        );
    }
  }

  return new ApiFailure(502, 'PROVIDER_ERROR', fallback, true);
}
