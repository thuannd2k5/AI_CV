export const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024

export async function extractCvText(file: File, signal: AbortSignal) {
  const form = new FormData()
  form.set('file', file)

  const response = await fetch('/api/cv/extract', {
    method: 'POST',
    body: form,
    cache: 'no-store',
    signal,
  }).catch(() => {
    throw new Error('Không kết nối được với máy chủ. Hãy thử lại.')
  })

  if (response.status === 413) {
    throw new Error('PDF vượt quá giới hạn 5 MiB.')
  }

  const payload: { text?: unknown; message?: unknown } | null = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(
      typeof payload?.message === 'string' ? payload.message : 'Không đọc được CV. Hãy thử lại.',
    )
  }

  if (typeof payload?.text !== 'string' || !payload.text.trim()) {
    throw new Error('Máy chủ chưa trả về văn bản CV. Hãy thử lại.')
  }

  return payload.text
}
