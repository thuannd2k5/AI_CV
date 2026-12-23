import type { CvReview } from './review-api.ts'
import { ApiRequestError, apiFailure, fetchApi, readApiFailure } from './api-error.ts'

export const MAX_QUESTION_LENGTH = 1_000
export const MAX_HISTORY_MESSAGES = 6
export const MAX_HISTORY_ITEM_LENGTH = 2_000

export type ChatMessage = { role: 'user' | 'assistant'; content: string }
type ChatRequest = {
  cvText: string
  review: CvReview
  question: string
  history: ChatMessage[]
}

type StreamEvent = { type?: unknown; text?: unknown; code?: unknown; message?: unknown; retryable?: unknown; retryAfterSeconds?: unknown }

export async function streamChat(
  input: ChatRequest,
  onDelta: (text: string) => void,
  signal: AbortSignal,
) {
  const response = await fetchApi('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    signal,
  })

  if (!response.ok) {
    throw await readApiFailure(response, 'Chưa thể gửi câu hỏi. Hãy thử lại.')
  }

  if (!response.body || !response.headers.get('content-type')?.includes('application/x-ndjson')) {
    throw new ApiRequestError('Máy chủ chưa trả về luồng chat. Hãy thử lại.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      pending += decoder.decode(value, { stream: !done })
      const lines = pending.split('\n')
      pending = done ? '' : (lines.pop() ?? '')

      for (const line of lines) {
        if (!line.trim()) continue
        const event: StreamEvent | null = JSON.parse(line)
        if (event?.type === 'done') return
        if (event?.type === 'delta' && typeof event.text === 'string') {
          onDelta(event.text)
          continue
        }
        if (event?.type === 'error' && typeof event.message === 'string') {
          throw apiFailure(event, 'Chưa thể hoàn tất câu trả lời. Hãy thử lại.')
        }
        throw new ApiRequestError('Luồng chat trả về dữ liệu không hợp lệ. Hãy thử lại.')
      }

      if (done) throw new ApiRequestError('Kết nối bị ngắt trước khi câu trả lời hoàn tất.')
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
