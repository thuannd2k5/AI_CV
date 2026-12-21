import {
  ApiError,
  type GenerateContentResponse,
  type GoogleGenAI,
} from '@google/genai';
import { REVIEW_SYSTEM_INSTRUCTION, reviewContents } from './review-prompt.js';
import { ReviewProviderError, type ReviewProvider } from './review.provider.js';
import { REVIEW_JSON_SCHEMA } from './review-result.js';

const REVIEW_TIMEOUT_MS = 25_000;

export class GeminiReviewProvider implements ReviewProvider {
  constructor(
    private readonly models: Pick<GoogleGenAI['models'], 'generateContent'>,
    private readonly model: string,
  ) {}

  async generateReview(cvText: string): Promise<unknown> {
    const abortSignal = AbortSignal.timeout(REVIEW_TIMEOUT_MS);
    let response: GenerateContentResponse;
    try {
      response = await this.models.generateContent({
        model: this.model,
        contents: reviewContents(cvText),
        config: {
          systemInstruction: REVIEW_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseJsonSchema: REVIEW_JSON_SCHEMA,
          abortSignal,
          httpOptions: { retryOptions: { attempts: 1 } },
        },
      });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : undefined;
      if (abortSignal.aborted || status === 408 || status === 504) {
        throw new ReviewProviderError('timeout');
      }
      if (status === 429) throw new ReviewProviderError('rate-limit');
      throw error;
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
}
