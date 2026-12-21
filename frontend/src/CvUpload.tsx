import { useEffect, useRef, useState } from 'react'
import { extractCvText, MAX_PDF_SIZE_BYTES } from './cv-api.ts'

type FileDetails = {
  name: string
  size: number
}

type UploadState =
  | { status: 'idle' }
  | { status: 'reading'; file: FileDetails }
  | { status: 'success'; file: FileDetails; text: string }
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

  useEffect(() => () => activeRequest.current?.abort(), [])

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
        setUpload({ status: 'success', file: details, text })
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

  function clearUpload() {
    activeRequest.current?.abort()
    activeRequest.current = null
    setUpload({ status: 'idle' })
    pickButton.current?.focus()
  }

  const file = 'file' in upload ? upload.file : undefined

  return (
    <section aria-labelledby="cv-upload-heading">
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
          aria-describedby="cv-upload-hint"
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
        <details className="text-preview">
          <summary>Xem văn bản đã đọc</summary>
          <pre>{upload.text}</pre>
        </details>
      )}
    </section>
  )
}
