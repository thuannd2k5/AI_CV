export const REVIEW_PROVIDER = Symbol('REVIEW_PROVIDER');

export interface ReviewProvider {
  generateReview(cvText: string): Promise<unknown>;
}

export class ReviewProviderError extends Error {
  constructor(readonly reason: 'rate-limit' | 'timeout') {
    super(reason);
  }
}
