import { BadRequestException } from '@nestjs/common';
import { MAX_CV_TEXT_LENGTH } from '../cv/cv-text.js';
import { isCvReview, type CvReview } from '../review/review-result.js';

const MAX_QUESTION_LENGTH = 1_000;
const MAX_HISTORY_MESSAGES = 6;
const MAX_HISTORY_ITEM_LENGTH = 2_000;
const MAX_REVIEW_LENGTH = 12_000;

export type ChatMessage = { role: 'user' | 'assistant'; content: string };
export type ChatRequest = {
  cvText: string;
  question: string;
  review: CvReview;
  history: ChatMessage[];
};

function invalid(message: string): never {
  throw new BadRequestException({
    code: 'INVALID_CHAT_REQUEST',
    message,
    retryable: false,
  });
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== 'object' || !value) return false;
  const message = value as Partial<ChatMessage>;
  return (
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string' &&
    message.content.length <= MAX_HISTORY_ITEM_LENGTH &&
    message.content.trim().length > 0
  );
}

export function parseChatRequest(body: unknown): ChatRequest {
  if (typeof body !== 'object' || !body) invalid('Thiếu dữ liệu cuộc chat.');
  const { cvText, question, review, history } = body as Partial<ChatRequest>;
  if (
    typeof cvText !== 'string' ||
    !cvText.trim() ||
    cvText.length > MAX_CV_TEXT_LENGTH
  ) {
    invalid('Văn bản CV phải có từ 1 đến 20.000 ký tự.');
  }
  if (
    typeof question !== 'string' ||
    !question.trim() ||
    question.length > MAX_QUESTION_LENGTH
  ) {
    invalid('Câu hỏi phải có từ 1 đến 1.000 ký tự.');
  }
  if (!isCvReview(review)) invalid('Cần bản đánh giá hợp lệ để hỏi tiếp.');

  const { verdict, strengths, fixes, rewrittenBullets } = review;
  const reviewLength = [
    verdict,
    ...strengths,
    ...fixes,
    ...rewrittenBullets,
  ].reduce((total, item) => total + item.length, 0);
  if (reviewLength > MAX_REVIEW_LENGTH)
    invalid('Bản đánh giá quá dài để hỏi tiếp.');

  if (
    !Array.isArray(history) ||
    history.length > MAX_HISTORY_MESSAGES ||
    !history.every(isChatMessage)
  ) {
    invalid('Lịch sử chat chỉ được gửi tối đa 6 tin nhắn hợp lệ.');
  }

  return {
    cvText: cvText.trim(),
    question: question.trim(),
    review: { verdict, strengths, fixes, rewrittenBullets },
    history: history.map(({ role, content }) => ({ role, content })),
  };
}
