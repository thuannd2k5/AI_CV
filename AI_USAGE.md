# Sử dụng AI trong dự án

| Công cụ | Phần được hỗ trợ |
| --- | --- |
| OpenAI Codex | Đối chiếu đề bài, lập kế hoạch, viết và rà soát code React/NestJS, tích hợp Gemini, chuẩn bị fixture và test, thiết lập CI/CD và soạn tài liệu. |
| Codex với Figma MCP | Dựng bản thiết kế giao diện tải CV, xem đánh giá và hỏi đáp trên desktop và mobile trước khi triển khai. |
| Google Gemini API | Tạo đánh giá CV theo cấu trúc và phản hồi chat trong ứng dụng. NestJS gọi API bằng model `gemini-3.5-flash-lite` theo cấu hình mặc định. |

## Ví dụ đã sửa sau khi kiểm tra

Phiên bản xử lý lỗi ban đầu do Codex hỗ trợ nhận biết Gemini trả HTTP `429` từ lỗi của SDK. Cách đó bỏ sót `Retry-After`, nên giao diện không biết nên chờ bao lâu trước khi bật nút **Thử lại**. [Phiên bản ban đầu](https://github.com/thuannd2k5/AI_CV/blob/8864ddb/backend/src/ai/gemini.provider.ts)

Bản sửa đọc `Retry-After` ở phản hồi HTTP trước khi SDK chuyển phản hồi thành lỗi, trả thời gian chờ qua API và hiển thị đếm ngược ở lượt hỏi đang lỗi. Test tích hợp giả lập Gemini trả `429` kèm header, rồi xác nhận backend giữ thời gian chờ trong cả header và JSON. [Bản sửa](https://github.com/thuannd2k5/AI_CV/commit/7ddec093fb049c739a58c7561927c9eeabbbad2f) · [Test tích hợp](backend/test/chat.e2e-spec.ts)

## Kiểm thử của ứng viên

Thuận chọn NestJS cho backend và kiểm thử thủ công qua từng giai đoạn, gồm upload PDF, đánh giá, hỏi đáp và phục hồi sau lỗi. Trước khi nghiệm thu bản deploy, Thuận mở URL Render trong cửa sổ ẩn danh, tải CV mẫu và xác nhận chat trả lời theo nội dung CV. Dự án dùng PDF giả lập trong repo để người chấm có thể lặp lại các ca kiểm thử.
