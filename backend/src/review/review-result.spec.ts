import { isCvReview, type CvReview } from './review-result.js';

const sampleReview: CvReview = {
  verdict: 'CV có dự án và kỹ năng phù hợp với một đợt thực tập.',
  strengths: ['Có dự án', 'Nêu rõ công nghệ', 'Có mục kỹ năng'],
  fixes: ['Nêu phạm vi', 'Mô tả kiểm thử', 'Thêm link'],
  rewrittenBullets: ['Xây một endpoint', 'Viết test cho luồng chính'],
};

describe('review result validation', () => {
  it('accepts both two and three rewritten bullets', () => {
    expect(isCvReview(sampleReview)).toBe(true);
    expect(
      isCvReview({ ...sampleReview, rewrittenBullets: ['Một', 'Hai', 'Ba'] }),
    ).toBe(true);
  });

  it.each([
    null,
    { ...sampleReview, verdict: ' ' },
    { ...sampleReview, strengths: ['Một', 'Hai'] },
    { ...sampleReview, fixes: ['Một', '', 'Ba'] },
    { ...sampleReview, rewrittenBullets: ['Một', 'Hai', 'Ba', 'Bốn'] },
    { ...sampleReview, rewrittenBullets: ['Một', 2] },
  ])('rejects an incomplete or invalid review %#', (review) => {
    expect(isCvReview(review)).toBe(false);
  });
});
