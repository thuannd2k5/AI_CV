export type CvReview = {
  verdict: string;
  strengths: string[];
  fixes: string[];
  rewrittenBullets: string[];
};

const stringList = (minItems: number, maxItems: number) => ({
  type: 'array',
  minItems,
  maxItems,
  items: { type: 'string' },
});

export const REVIEW_JSON_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string' },
    strengths: stringList(3, 3),
    fixes: stringList(3, 3),
    rewrittenBullets: stringList(2, 3),
  },
  required: ['verdict', 'strengths', 'fixes', 'rewrittenBullets'],
};

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasTextItems(value: unknown, allowedLengths: number[]): boolean {
  return (
    Array.isArray(value) &&
    allowedLengths.includes(value.length) &&
    [...value].every(hasText)
  );
}

export function isCvReview(value: unknown): value is CvReview {
  if (typeof value !== 'object' || value === null) return false;

  const review = value as Partial<Record<keyof CvReview, unknown>>;
  return (
    hasText(review.verdict) &&
    hasTextItems(review.strengths, [3]) &&
    hasTextItems(review.fixes, [3]) &&
    hasTextItems(review.rewrittenBullets, [2, 3])
  );
}
