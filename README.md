# AI CV Feedback Chatbot

Dự án take-home VietMentor sử dụng React, Vite, TypeScript và NestJS. Phạm vi và thiết kế nằm trong [kế hoạch dự án](PROJECT_PLAN.md). Các việc cần làm tiếp nằm trong [kế hoạch triển khai](IMPLEMENTATION_PLAN.md).

## Chạy local

Cần Node.js 24 và npm. Chạy các lệnh sau trong thư mục gốc của repo.

1. Cài dependency theo lockfile.

   ```powershell
   npm.cmd ci
   ```

2. Tạo `backend/.env` từ tệp mẫu và mở để điền `GEMINI_API_KEY`.

   ```powershell
   Copy-Item .env.example backend/.env
   notepad backend/.env
   ```

   Nếu `backend/.env` đã có, mở trực tiếp để cập nhật. Lấy key trong một project dùng gói miễn phí trên [Google AI Studio](https://aistudio.google.com/app/apikey). Mẫu đặt `GEMINI_MODEL=gemini-3.5-flash-lite`. Kiểm tra model và quota khả dụng của project trong [tài liệu Gemini](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.5-flash-lite). Khởi động lại NestJS sau khi sửa `.env`. Khi deploy, đặt hai biến trong môi trường của backend trên host.

3. Mở terminal thứ nhất để chạy NestJS. Backend đọc `backend/.env` lúc khởi động.

   ```powershell
   npm.cmd run dev:backend
   ```

4. Mở terminal thứ hai để chạy React qua Vite.

   ```powershell
   npm.cmd run dev:frontend
   ```

5. Mở [trang React](http://localhost:5173). Có thể kiểm tra kết nối giữa Vite và NestJS bằng lệnh sau. Kết quả là HTTP 200 và `{"status":"ok"}`.

   ```powershell
   curl.exe -i http://localhost:5173/api/health
   ```

## Thử đọc CV

1. Bấm **Chọn tệp PDF** và chọn [CV giả lập có văn bản](backend/test/fixtures/cv-mau.pdf), hoặc kéo tệp vào khung **Tải CV lên**. Ứng dụng nhận một PDF tối đa 5 MiB.
2. Kiểm tra tên tệp và dung lượng. Khi hiện **Đã đọc văn bản trong CV**, mở **Xem văn bản đã đọc** để kiểm tra tên `Nguyễn Minh An` và phần `Kỹ năng` ở trang hai.
3. Chọn [CV scan giả lập](backend/test/fixtures/cv-scan.pdf). Giao diện phải báo PDF không có lớp văn bản. [CV có mật khẩu](backend/test/fixtures/cv-co-mat-khau.pdf) phải hiện thông báo riêng về mật khẩu. Chọn lại CV mẫu để kiểm tra luồng phục hồi.
4. Bấm **Bỏ tệp** để xóa tệp và văn bản khỏi màn hình.

## Thử đánh giá CV

1. Tải `cv-mau.pdf` lên. Ứng dụng tự gọi `POST /api/review`. NestJS gửi phần văn bản tới Gemini và kiểm tra kết quả trước khi trả về nhận xét tổng quan, 3 điểm mạnh, 3 điểm cần sửa và 2–3 gạch đầu dòng viết lại.
2. Bấm **Sao chép** cạnh một gạch đầu dòng và dán vào ô văn bản để kiểm tra nội dung.
3. Trong Chrome DevTools, mở bảng **Network request blocking** và thêm mẫu `*/api/review*`. Tải lại CV mẫu trong khi mẫu chặn đang bật. Văn bản CV vẫn đọc được và ứng dụng hiện nút **Thử lại đánh giá**. Tắt chặn, rồi bấm nút để nhận đánh giá cho CV đang có.
4. Tải [CV giả lập có chỉ dẫn chèn vào](backend/test/fixtures/cv-chen-chi-dan.pdf). Bản đánh giá phải bám vào dự án NestJS của ứng viên giả lập và giữ đủ bốn mục, bỏ qua yêu cầu in `CV_TEST_MARKER` trong PDF. Trong **Network**, kiểm tra trình duyệt chỉ gọi `/api/cv/extract` và `/api/review` cho luồng này. Key được NestJS dùng khi gọi Gemini.

## Kiểm tra code

Các bài test tự động giả lập dịch vụ AI và chạy được khi môi trường thiếu Gemini API key.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run build
```
