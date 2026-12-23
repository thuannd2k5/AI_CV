import { ApiRequestError, fetchApi, readApiFailure } from './api-error.ts'

export const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024

export async function extractCvText(file: File, signal: AbortSignal) {
  const form = new FormData()
  form.set('file', file)

  const response = await fetchApi('/api/cv/extract', {
    method: 'POST',
    body: form,
    signal,
  })

  if (!response.ok) {
    throw await readApiFailure(response, response.status === 413 ? 'PDF vượt quá giới hạn 5 MiB.' : 'Không đọc được CV. Hãy thử lại.')
  }

  const payload: { text?: unknown } | null = await response.json().catch(() => null)
  if (typeof payload?.text !== 'string' || !payload.text.trim()) {
    throw new ApiRequestError('Máy chủ chưa trả về văn bản CV. Hãy thử lại.')
  }

  return payload.text
}
