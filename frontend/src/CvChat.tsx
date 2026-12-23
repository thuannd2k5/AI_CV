import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import Markdown from 'react-markdown'
import { ApiRequestError } from './api-error.ts'
import {
  MAX_HISTORY_ITEM_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_QUESTION_LENGTH,
  streamChat,
  type ChatMessage,
} from './chat-api.ts'
import type { CvReview } from './review-api.ts'
import { useRetryWait } from './useRetryWait.ts'

type ChatTurn = {
  id: number
  question: string
  history: ChatMessage[]
  answer: string
  status: 'pending' | 'done' | 'stopped' | 'error'
  error?: ApiRequestError
}

type Props = {
  fileName: string
  fileSize: string
  cvText: string
  review: CvReview
  onReset: () => void
  children: ReactNode
}

const suggestions = [
  'Mình nên sửa phần nào trước?',
  'Giải thích điểm cần sửa thứ hai.',
]

function recentMessages(turns: ChatTurn[]): ChatMessage[] {
  return turns.flatMap<ChatMessage>((turn) => {
    if ((turn.status !== 'done' && turn.status !== 'stopped') || !turn.answer.trim()) return []

    return [
      { role: 'user', content: turn.question },
      { role: 'assistant', content: turn.answer.slice(0, MAX_HISTORY_ITEM_LENGTH) },
    ]
  }).slice(-MAX_HISTORY_MESSAGES)
}

export function CvChat({ fileName, fileSize, cvText, review, onReset, children }: Props) {
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [draft, setDraft] = useState('')
  const [view, setView] = useState<'review' | 'chat'>('review')
  const [isFollowing, setIsFollowing] = useState(true)
  const [retryAt, setRetryAt] = useState<number>()
  const retryWait = useRetryWait(retryAt)
  const viewport = useRef<HTMLDivElement>(null)
  const closeDialog = useRef<HTMLDialogElement>(null)
  const nextId = useRef(0)
  const activeRequest = useRef<{ id: number; controller: AbortController } | null>(null)
  const followReplies = useRef(true)
  const lastView = useRef(view)
  const pending = turns.some((turn) => turn.status === 'pending')

  useEffect(() => {
    function abortRequest() {
      const request = activeRequest.current
      activeRequest.current = null
      request?.controller.abort()
    }

    window.addEventListener('pagehide', abortRequest)
    return () => {
      window.removeEventListener('pagehide', abortRequest)
      abortRequest()
    }
  }, [])

  useLayoutEffect(() => {
    const area = viewport.current
    const changedView = lastView.current !== view
    lastView.current = view
    if (!area) return
    if (changedView && view === 'review') area.scrollTop = 0
    if (view === 'chat' && (changedView || followReplies.current)) area.scrollTop = area.scrollHeight
  }, [turns, view])

  function scrollToLatest() {
    followReplies.current = true
    setIsFollowing(true)
    const area = viewport.current
    if (area) area.scrollTop = area.scrollHeight
  }

  function handleScroll() {
    const area = viewport.current
    if (!area || view !== 'chat') return
    const atBottom = area.scrollHeight - area.scrollTop - area.clientHeight <= 24
    followReplies.current = atBottom
    setIsFollowing(atBottom)
  }

  function patchTurn(id: number, update: (turn: ChatTurn) => ChatTurn) {
    setTurns((previous) => previous.map((turn) => turn.id === id ? update(turn) : turn))
  }

  async function requestReply(turn: ChatTurn, retry: boolean) {
    if (activeRequest.current || (retryAt ?? 0) > Date.now()) return

    const controller = new AbortController()
    activeRequest.current = { id: turn.id, controller }
    if (!retry) scrollToLatest()
    setView('chat')
    if (retry) patchTurn(turn.id, () => turn)
    else setTurns((previous) => [...previous, turn])

    try {
      await streamChat(
        { cvText, review, question: turn.question, history: turn.history },
        (text) => {
          if (activeRequest.current?.controller === controller) {
            patchTurn(turn.id, (current) => ({ ...current, answer: current.answer + text }))
          }
        },
        controller.signal,
      )
      if (activeRequest.current?.controller === controller) {
        patchTurn(turn.id, (current) => ({ ...current, status: 'done' }))
      }
    } catch (error) {
      if (activeRequest.current?.controller === controller) {
        const failure = error instanceof ApiRequestError
          ? error
          : new ApiRequestError('Kết nối bị gián đoạn. Hãy thử lại câu hỏi này.')
        if (failure.retryAt) setRetryAt(failure.retryAt)
        patchTurn(turn.id, (current) => ({ ...current, status: 'error', error: failure }))
      }
    } finally {
      if (activeRequest.current?.controller === controller) activeRequest.current = null
    }
  }

  function send(value: string) {
    const question = value.trim()
    if (!question || question.length > MAX_QUESTION_LENGTH || activeRequest.current || (retryAt ?? 0) > Date.now()) return

    setDraft('')
    void requestReply({ id: nextId.current++, question, history: recentMessages(turns), answer: '', status: 'pending' }, false)
  }

  function stop() {
    const request = activeRequest.current
    if (!request) return
    activeRequest.current = null
    request.controller.abort()
    patchTurn(request.id, (current) => ({ ...current, status: 'stopped' }))
  }

  function endSession() {
    const request = activeRequest.current
    activeRequest.current = null
    request?.controller.abort()
    onReset()
  }

  return (
    <main className="cv-workspace">
      <header className="cv-workspace-header">
        <h1>CV Feedback</h1>
        <div className="cv-session-actions">
          <button type="button" className="button-secondary" onClick={endSession}>Bắt đầu lại</button>
          <button type="button" className="button-secondary cv-close-chat" aria-label="Đóng chat" onClick={() => closeDialog.current?.showModal()}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </header>

      <aside className="cv-session" aria-label="Phiên CV hiện tại">
        <div className="cv-session-content">
          <p className="cv-file-info"><strong>{fileName}</strong><span>PDF · {fileSize}</span></p>
          <nav aria-label="Phiên CV">
            <button type="button" className="button-secondary" aria-current={view === 'review' ? 'page' : undefined} onClick={() => setView('review')}>Đánh giá</button>
            <button type="button" className="button-secondary" aria-current={view === 'chat' ? 'page' : undefined} onClick={() => setView('chat')}>Hỏi đáp</button>
          </nav>
        </div>
        <p className="cv-session-privacy">Ứng dụng giữ CV và hội thoại trong tab này. Bắt đầu lại, đóng chat hoặc rời trang sẽ xóa dữ liệu phiên khỏi ứng dụng.</p>
      </aside>

      <section className="cv-workspace-body" aria-label="Đánh giá và hỏi đáp CV">
        <div className="cv-viewport" role="region" aria-label="Nội dung phiên CV" tabIndex={0} ref={viewport} onScroll={handleScroll}>
          {view === 'review' ? children : (
            <section aria-labelledby="cv-chat-heading" className="cv-conversation">
              <h2 id="cv-chat-heading">Hỏi thêm về CV</h2>
              {turns.length === 0 && <p>Chọn câu hỏi gợi ý hoặc nhập điều bạn muốn làm rõ.</p>}
              {turns.map((turn) => (
                <article key={turn.id} className="cv-turn">
                  <div className="cv-question"><strong>Bạn</strong><p>{turn.question}</p></div>
                  <div className="cv-answer">
                    <strong>CV Feedback</strong>
                    {turn.answer && <Markdown skipHtml disallowedElements={['img']}>{turn.answer}</Markdown>}
                    {turn.status === 'stopped' && <p className="cv-turn-status" role="status">Đã dừng trả lời.</p>}
                    {turn.status === 'error' && (
                      <div className="cv-chat-error">
                        <p role="alert">{turn.error?.message}</p>
                        {turn.error?.retryable && (
                          <button type="button" className="button-secondary" disabled={pending || retryWait > 0} onClick={() => { void requestReply({ ...turn, answer: '', status: 'pending', error: undefined }, true) }}>
                            {retryWait > 0 ? `Thử lại sau ${retryWait} giây` : 'Thử lại'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </section>
          )}
        </div>

        <div className="cv-dock">
          {view === 'chat' && !isFollowing && (
            <button type="button" className="button-secondary cv-jump" onClick={scrollToLatest}>Xuống cuối</button>
          )}
          {pending && <p className="cv-turn-status" role="status">Đang trả lời…</p>}
          {!pending && turns.length === 0 && (
            <div className="cv-suggestions" aria-label="Câu hỏi gợi ý">
              {suggestions.map((question) => (
                <button type="button" className="button-secondary" key={question} onClick={() => send(question)}>{question}</button>
              ))}
            </div>
          )}

          <form className="cv-composer" onSubmit={(event) => { event.preventDefault(); send(draft) }}>
            <textarea
              aria-label="Câu hỏi về CV"
              placeholder="Hỏi thêm về CV của bạn…"
              rows={1}
              maxLength={MAX_QUESTION_LENGTH}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                event.preventDefault()
                send(draft)
              }}
            />
            <div className="cv-composer-action">
              {pending
                ? <button type="button" className="button-secondary" onClick={stop}>Dừng</button>
                : <button type="submit" disabled={!draft.trim() || retryWait > 0}>Gửi</button>}
            </div>
          </form>
          <p className="cv-keyboard-hint">Enter để gửi · Shift+Enter để xuống dòng</p>
        </div>
      </section>

      <dialog className="cv-close-dialog" ref={closeDialog} aria-labelledby="cv-close-title" aria-describedby="cv-close-description">
        <h2 id="cv-close-title">Đóng chat?</h2>
        <p id="cv-close-description">CV, bản đánh giá và hội thoại sẽ được xóa khỏi phiên này.</p>
        <div className="cv-dialog-actions">
          <button type="button" className="button-secondary" autoFocus onClick={() => closeDialog.current?.close()}>Tiếp tục chat</button>
          <button type="button" className="cv-confirm-close" onClick={endSession}>Đóng và xóa CV</button>
        </div>
      </dialog>
    </main>
  )
}
