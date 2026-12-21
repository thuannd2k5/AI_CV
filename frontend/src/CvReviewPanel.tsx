import { useState } from 'react'
import type { CvReview } from './review-api.ts'

type CopyStatus =
  | { status: 'copied'; index: number }
  | { status: 'error' }
  | null

export function CvReviewPanel({ review }: { review: CvReview }) {
  const [copyStatus, setCopyStatus] = useState<CopyStatus>(null)

  async function copyBullet(bullet: string, index: number) {
    try {
      await navigator.clipboard.writeText(bullet)
      setCopyStatus({ status: 'copied', index })
    } catch {
      setCopyStatus({ status: 'error' })
    }
  }

  return (
    <section className="review-panel" aria-labelledby="review-heading">
      <h2 id="review-heading">Đánh giá CV</h2>
      <p>Dữ liệu giả lập cho CV mẫu Nguyễn Minh An.</p>

      <section className="review-card">
        <h3>Nhận xét tổng quan</h3>
        <p>{review.verdict}</p>
      </section>

      <section className="review-card">
        <h3>Điểm mạnh</h3>
        <ul>
          {review.strengths.map((strength, index) => <li key={index}>{strength}</li>)}
        </ul>
      </section>

      <section className="review-card">
        <h3>Điểm cần sửa</h3>
        <ol>
          {review.fixes.map((fix, index) => <li key={index}>{fix}</li>)}
        </ol>
      </section>

      <section className="review-card">
        <h3>Gạch đầu dòng viết lại</h3>
        <ul className="rewritten-bullets">
          {review.rewrittenBullets.map((bullet, index) => (
            <li key={index}>
              <span>{bullet}</span>
              <button
                type="button"
                className="button-secondary"
                aria-label={`Sao chép gạch đầu dòng ${index + 1}`}
                onClick={() => { void copyBullet(bullet, index) }}
              >
                {copyStatus?.status === 'copied' && copyStatus.index === index ? 'Đã sao chép' : 'Sao chép'}
              </button>
            </li>
          ))}
        </ul>
        <div role="status">
          {copyStatus?.status === 'copied' && <p>Đã sao chép gạch đầu dòng {copyStatus.index + 1}.</p>}
          {copyStatus?.status === 'error' && <p>Hãy bôi đen gạch đầu dòng để sao chép thủ công.</p>}
        </div>
      </section>
    </section>
  )
}
