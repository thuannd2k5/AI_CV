import { ApiRequestError, fetchApi, readApiFailure } from './api-error.ts'

export type CvReview = {
  verdict: string
  strengths: string[]
  fixes: string[]
  rewrittenBullets: string[]
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

export async function requestCvReview(cvText: string, signal: AbortSignal): Promise<CvReview> {
  const response = await fetchApi('/api/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cvText }),
    signal,
  })

  if (!response.ok) {
    throw await readApiFailure(response, 'Chưa thể tạo đánh giá CV. Hãy thử lại.')
  }

  const payload: Partial<Record<keyof CvReview, unknown>> | null = await response.json().catch(() => null)
  if (
    typeof payload?.verdict !== 'string' ||
    !isTextList(payload.strengths) ||
    !isTextList(payload.fixes) ||
    !isTextList(payload.rewrittenBullets)
  ) {
    throw new ApiRequestError('Bản đánh giá trả về chưa đủ các mục yêu cầu. Hãy thử lại.')
  }

  return {
    verdict: payload.verdict,
    strengths: payload.strengths,
    fixes: payload.fixes,
    rewrittenBullets: payload.rewrittenBullets,
  }
}
