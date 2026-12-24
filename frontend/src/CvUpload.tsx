import { useEffect, useRef, useState } from 'react'
import { extractCvText, MAX_PDF_SIZE_BYTES } from './cv-api.ts'
import { CvReviewPanel } from './CvReviewPanel.tsx'
import { requestCvReview, type CvReview } from './review-api.ts'
import { CvChat } from './CvChat.tsx'
import { ApiRequestError } from './api-error.ts'
import { useRetryWait } from './useRetryWait.ts'

type FileDetails = {
  name: string
  size: number
}

type ExtractedCv = { file: FileDetails; text: string }

type ReviewState =
  | { status: 'loading' }
  | { status: 'ready'; result: CvReview }
  | { status: 'error'; error: ApiRequestError }

type UploadState =
  | { status: 'idle' }
  | { status: 'reading'; file: FileDetails }
  | ({ status: 'success'; review: ReviewState } & ExtractedCv)
  | { status: 'error'; message: string; file?: FileDetails }

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`

  const formatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
  if (size < 1024 * 1024) return `${formatter.format(size / 1024)} KiB`

  return `${formatter.format(size / (1024 * 1024))} MiB`
}

export function CvUpload() {
  const [upload, setUpload] = useState<UploadState>({ status: 'idle' })
  const fileInput = useRef<HTMLInputElement>(null)
  const pickButton = useRef<HTMLButtonElement>(null)
  const activeRequest = useRef<AbortController | null>(null)
  const reviewFailure = upload.status === 'success' && upload.review.status === 'error' ? upload.review.error : undefined
  const retryWait = useRetryWait(reviewFailure?.retryAt)

  useEffect(() => {
    function clearSession() {
      activeRequest.current?.abort()
      activeRequest.current = null
      setUpload({ status: 'idle' })
    }

    function restorePage(event: PageTransitionEvent) {
      if (event.persisted) clearSession()
    }

    window.addEventListener('pagehide', clearSession)
    window.addEventListener('pageshow', restorePage)
    return () => {
      window.removeEventListener('pagehide', clearSession)
      window.removeEventListener('pageshow', restorePage)
      activeRequest.current?.abort()
      activeRequest.current = null
    }
  }, [])

  async function loadReview(cv: ExtractedCv, controller: AbortController) {
    const extracted = { status: 'success' as const, file: cv.file, text: cv.text }
    setUpload({ ...extracted, review: { status: 'loading' } })

    try {
      const result = await requestCvReview(cv.text, controller.signal)
      if (activeRequest.current === controller) {
        setUpload({ ...extracted, review: { status: 'ready', result } })
      }
    } catch (error) {
      if (activeRequest.current === controller && !controller.signal.aborted) {
        setUpload({
          ...extracted,
          review: {
            status: 'error',
            error: error instanceof ApiRequestError ? error : new ApiRequestError('Chưa thể tạo đánh giá CV. Hãy thử lại.'),
          },
        })
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  async function selectFiles(files: FileList | null) {
    if (!files?.length) return

    activeRequest.current?.abort()
    activeRequest.current = null

    if (files.length !== 1) {
      setUpload({ status: 'error', message: 'Hãy chọn một tệp PDF mỗi lần.' })
      return
    }

    const file = files[0]
    const details = { name: file.name, size: file.size }
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setUpload({ status: 'error', file: details, message: 'Hãy chọn tệp PDF.' })
      return
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      setUpload({ status: 'error', file: details, message: 'PDF vượt quá giới hạn 5 MiB.' })
      return
    }

    const controller = new AbortController()
    activeRequest.current = controller
    setUpload({ status: 'reading', file: details })

    try {
      const text = await extractCvText(file, controller.signal)
      if (activeRequest.current === controller) {
        await loadReview({ file: details, text }, controller)
      }
    } catch (error) {
      if (activeRequest.current === controller && !controller.signal.aborted) {
        setUpload({
          status: 'error',
          file: details,
          message: error instanceof Error ? error.message : 'Không đọc được CV. Hãy thử lại.',
        })
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  function retryReview() {
    if (upload.status !== 'success' || !reviewFailure?.retryable || activeRequest.current || (reviewFailure.retryAt ?? 0) > Date.now()) return

    const controller = new AbortController()
    activeRequest.current = controller
    void loadReview(upload, controller)
  }

  function clearUpload() {
    activeRequest.current?.abort()
    activeRequest.current = null
    setUpload({ status: 'idle' })
    requestAnimationFrame(() => pickButton.current?.focus())
  }

  const file = 'file' in upload ? upload.file : undefined

  if (upload.status === 'success' && upload.review.status === 'ready') {
    return (
      <CvChat
        fileName={upload.file.name}
        fileSize={formatFileSize(upload.file.size)}
        cvText={upload.text}
        review={upload.review.result}
        onReset={clearUpload}
      >
        <CvReviewPanel review={upload.review.result} />
        <details className="text-preview cv-source-preview">
          <summary>Xem văn bản đã đọc</summary>
          <pre>{upload.text}</pre>
        </details>
      </CvChat>
    )
  }

  return (
    <main className="cv-upload-page" aria-labelledby="cv-upload-heading">
      <h1>AI CV Feedback Chatbot</h1>
      <div
        className="upload-zone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          void selectFiles(event.dataTransfer.files)
        }}
      >
        <h2 id="cv-upload-heading">Tải CV lên</h2>
        <p id="cv-upload-hint">Kéo thả một tệp PDF vào đây. Dung lượng tối đa 5 MiB.</p>
        <p className="upload-privacy" id="cv-upload-privacy">
          Dùng CV mẫu hoặc CV đã bỏ thông tin cá nhân, nhạy cảm và bảo mật.
          Văn bản CV được gửi tới Gemini để đánh giá và hỏi đáp. Ứng dụng giữ CV trong tab này
          đến khi bạn bỏ tệp, bắt đầu lại, đóng chat hoặc rời trang.
        </p>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={(event) => {
            void selectFiles(event.currentTarget.files)
            event.currentTarget.value = ''
          }}
        />
        <button
          ref={pickButton}
          type="button"
          aria-describedby="cv-upload-hint cv-upload-privacy"
          onClick={() => fileInput.current?.click()}
        >
          Chọn tệp PDF
        </button>
      </div>

      {file && (
        <div className="upload-file">
          <p>
            <strong>{file.name}</strong> <span>· {formatFileSize(file.size)}</span>
          </p>
          <button type="button" className="button-secondary" onClick={clearUpload}>
            Bỏ tệp
          </button>
        </div>
      )}

      <div role="status">
        {upload.status === 'reading' && <p>Đang đọc văn bản trong CV…</p>}
        {upload.status === 'success' && <p>Đã đọc văn bản trong CV.</p>}
      </div>

      {upload.status === 'reading' && <progress aria-label="Đang đọc văn bản trong CV" />}
      {upload.status === 'error' && (
        <p role="alert" className="upload-error">{upload.message}</p>
      )}
      {upload.status === 'success' && (
        <>
          <details className="text-preview">
            <summary>Xem văn bản đã đọc</summary>
            <pre>{upload.text}</pre>
          </details>

          {upload.review.status === 'loading' && <p role="status">Đang tạo bản đánh giá CV…</p>}
          {reviewFailure && (
            <div className="review-error">
              <p role="alert" className="upload-error">{reviewFailure.message}</p>
              {reviewFailure.retryable && (
                <button type="button" className="button-secondary" onClick={retryReview} disabled={retryWait > 0}>
                  {retryWait > 0 ? `Thử lại sau ${retryWait} giây` : 'Thử lại đánh giá'}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </main>
  )
}
