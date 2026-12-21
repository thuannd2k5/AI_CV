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
  const response = await fetch('/api/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cvText }),
    cache: 'no-store',
    signal,
  }).catch(() => {
    throw new Error('Không kết nối được với máy chủ. Hãy thử lại.')
  })

  const payload: Partial<Record<keyof CvReview | 'message', unknown>> | null =
    await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(
      typeof payload?.message === 'string' ? payload.message : 'Chưa thể tạo đánh giá CV. Hãy thử lại.',
    )
  }

  if (
    typeof payload?.verdict !== 'string' ||
    !isTextList(payload.strengths) ||
    !isTextList(payload.fixes) ||
    !isTextList(payload.rewrittenBullets)
  ) {
    throw new Error('Bản đánh giá trả về chưa đủ các mục yêu cầu. Hãy thử lại.')
  }

  return {
    verdict: payload.verdict,
    strengths: payload.strengths,
    fixes: payload.fixes,
    rewrittenBullets: payload.rewrittenBullets,
  }
}
