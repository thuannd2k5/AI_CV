import type { CvReview } from './review-api.ts'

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

export class ChatStreamError extends Error {
  readonly retryable: boolean

  constructor(message: string, retryable = true) {
    super(message)
    this.retryable = retryable
  }
}

type EventPayload = { type?: unknown; text?: unknown; message?: unknown; retryable?: unknown }

export async function streamChat(
  input: ChatRequest,
  onDelta: (text: string) => void,
  signal: AbortSignal,
) {
  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    cache: 'no-store',
    signal,
  })

  if (!response.ok) {
    const error: EventPayload | null = await response.json().catch(() => null)
    throw new ChatStreamError(
      typeof error?.message === 'string' ? error.message : 'Chưa thể gửi câu hỏi. Hãy thử lại.',
      typeof error?.retryable === 'boolean' ? error.retryable : response.status >= 500,
    )
  }

  if (!response.body || !response.headers.get('content-type')?.includes('application/x-ndjson')) {
    throw new ChatStreamError('Máy chủ chưa trả về luồng chat. Hãy thử lại.')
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
        const event: EventPayload | null = JSON.parse(line)
        if (event?.type === 'done') return
        if (event?.type === 'delta' && typeof event.text === 'string') {
          onDelta(event.text)
          continue
        }
        if (event?.type === 'error' && typeof event.message === 'string') {
          throw new ChatStreamError(event.message, event.retryable !== false)
        }
        throw new ChatStreamError('Luồng chat trả về dữ liệu không hợp lệ. Hãy thử lại.')
      }

      if (done) throw new ChatStreamError('Kết nối bị ngắt trước khi câu trả lời hoàn tất.')
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
