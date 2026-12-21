export const REVIEW_PROVIDER = Symbol('REVIEW_PROVIDER');

export interface ReviewProvider {
  generateReview(cvText: string): Promise<unknown>;
}
