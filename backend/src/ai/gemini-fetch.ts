import { AiProviderError } from './ai.provider.js';

function retryDelay(value: string | null): number | undefined {
  if (!value) return;
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds * 1000) ? seconds : undefined;
  }

  if (!value.endsWith('GMT')) return;
  const date = Date.parse(value);
  if (Number.isFinite(date))
    return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

// The SDK's ApiError exposes the status, but drops upstream response headers.
export function preserveRetryAfter(fetcher: typeof fetch): typeof fetch {
  return async (input, init) => {
    const response = await fetcher(input, init);
    if (response.status !== 429) return response;

    const seconds = retryDelay(response.headers.get('Retry-After'));
    await response.body?.cancel().catch(() => {});
    throw new AiProviderError('rate-limit', seconds);
  };
}
