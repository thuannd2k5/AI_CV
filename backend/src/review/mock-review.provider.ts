import type { CvReview } from './review-result.js';
import type { AiProvider } from '../ai/ai.provider.js';

export class MockReviewProvider implements Pick<AiProvider, 'generateReview'> {
  generateReview(): Promise<CvReview> {
    return Promise.resolve({
      verdict:
        'Bản mẫu minh họa cách trình bày phản hồi cho CV ứng tuyển thực tập phát triển phần mềm.',
      strengths: [
        'Mục tiêu ứng tuyển được đặt ngay đầu CV.',
        'Kinh nghiệm dự án có nhắc đến cả NestJS và React.',
        'Phần kỹ năng liệt kê TypeScript, kiểm thử API và Git.',
      ],
      fixes: [
        'Nêu rõ chức năng bạn trực tiếp triển khai trong dự án.',
        'Mô tả cách bạn kiểm thử một luồng cụ thể và kết quả thực tế.',
        'Thêm link repo hoặc bản demo nếu dự án có thể chia sẻ.',
      ],
      rewrittenBullets: [
        'Phát triển API bằng NestJS và giao diện bằng React cho dự án mẫu.',
        'Kiểm thử API bằng các tình huống [đã kiểm thử] và ghi nhận [kết quả thực tế].',
      ],
    });
  }
}
