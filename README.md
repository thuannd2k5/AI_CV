# AI CV Feedback Chatbot

[![CI trên main](https://github.com/thuannd2k5/AI_CV/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/thuannd2k5/AI_CV/actions/workflows/ci.yml)

Dự án take-home VietMentor sử dụng React, Vite, TypeScript và NestJS. Phạm vi và thiết kế nằm trong [kế hoạch dự án](PROJECT_PLAN.md). Các việc cần làm tiếp nằm trong [kế hoạch triển khai](IMPLEMENTATION_PLAN.md).

[Mở ứng dụng trên Render](https://ai-cv-feedback.onrender.com/) · [Tải CV mẫu](backend/test/fixtures/cv-mau.pdf) · [Cách sử dụng AI khi làm bài](AI_USAGE.md)

Tải CV mẫu để nhận đánh giá, rồi hỏi **“Dự án trong CV dùng những công nghệ nào?”**. Lượt mở đầu tiên có thể chậm khi Render Free khởi động lại dịch vụ sau một thời gian không có truy cập.

## Kiến trúc

```mermaid
flowchart LR
    Browser["Trình duyệt · React"] -->|"PDF, văn bản CV và câu hỏi"| Server["NestJS · /api"]
    Server -->|"Văn bản CV và ngữ cảnh"| Gemini["Gemini 3.5 Flash-Lite"]
    Gemini -->|"JSON đánh giá và luồng văn bản"| Server
    Server -->|"JSON và NDJSON"| Browser
```

1. **Đọc PDF.** [`POST /api/cv/extract`](backend/src/cv/cv.controller.ts) nhận tệp tối đa 5 MiB. NestJS dùng PDF.js để trích văn bản trong bộ nhớ và trả thông báo riêng cho PDF hỏng, PDF scan và PDF có mật khẩu.
2. **Đánh giá.** [`POST /api/review`](backend/src/review/review.controller.ts) gửi văn bản đến Gemini. Backend yêu cầu JSON theo schema rồi kiểm tra lại số mục trước khi hiển thị nhận xét, 3 điểm mạnh, 3 điểm cần sửa và 2–3 gạch đầu dòng viết lại.
3. **Hỏi đáp.** [`POST /api/chat/stream`](backend/src/chat/chat.controller.ts) gửi kèm văn bản CV, bản đánh giá và tối đa 6 tin nhắn gần nhất. NestJS chuyển phản hồi của Gemini thành NDJSON để React hiển thị từng đoạn `delta`. Luồng kết thúc bằng `done` hoặc `error`. Nút **Dừng** hủy yêu cầu và giữ phần đã nhận.

Khi phát triển, Vite chuyển tiếp `/api` sang NestJS. Trên Render, NestJS phục vụ cả giao diện đã build và API trên cùng một URL HTTPS. Chỉ backend đọc Gemini key từ môi trường.

## Quyết định kỹ thuật và đánh đổi

- **React và NestJS.** Dùng React cho trạng thái phiên và NestJS để tách các phần PDF, đánh giá, chat và Gemini. Interface [`AiProvider`](backend/src/ai/ai.provider.ts) cho phép thay dịch vụ thật bằng stub khi kiểm thử. Một dịch vụ Render giúp dùng chung domain và cấu hình deploy.
- **Phiên chỉ ở trong tab.** React giữ CV, đánh giá và hội thoại trong bộ nhớ. App xóa phiên khi bỏ tệp, bắt đầu lại, xác nhận đóng chat hoặc rời trang. Backend xử lý PDF trong bộ nhớ, các phản hồi có dữ liệu CV dùng `Cache-Control: no-store`. Thiết kế này giúp bỏ database và đồng nghĩa với việc người dùng mất phiên khi tải lại trang.
- **Dùng Gemini Free.** Giới hạn độ dài CV và ngữ cảnh chat để giữ yêu cầu gọn. Khi gặp `429`, giao diện hiển thị lỗi tại lượt hỏi và đợi theo `Retry-After` nếu có. Với `503` trước khi nhận phản hồi, backend tự thử lại một lần sau một giây rồi báo Gemini đang quá tải nếu vẫn lỗi. Review có timeout 25 giây, chat có timeout 45 giây và dừng nếu 18 giây liên tục không nhận được văn bản mới. Một provider giúp cấu hình đơn giản, còn quota hoặc sự cố của Gemini có thể làm gián đoạn demo.
- **Xem nội dung CV là dữ liệu không đáng tin cậy.** Backend đặt quy tắc trong system instruction và truyền CV trong trường JSON riêng. Schema và bước kiểm tra kết quả giúp giữ cấu trúc review. Test gửi [PDF giả lập có chỉ dẫn chèn vào](backend/test/fixtures/cv-chen-chi-dan.pdf) để kiểm tra cách tách dữ liệu khỏi chỉ dẫn. Biện pháp này giảm khả năng CV lái model, và lời đáp vẫn phụ thuộc vào model.
- **Dữ liệu dùng để demo.** Dùng CV mẫu hoặc CV đã bỏ thông tin cá nhân, nhạy cảm và bảo mật. Văn bản được gửi tới Gemini để xử lý. Vòng đời lưu CV trong tab thuộc ứng dụng, còn việc Google xử lý dữ liệu tuân theo điều khoản của dịch vụ. [Điều khoản Gemini Free](https://ai.google.dev/gemini-api/terms#unpaid-services)

## Chạy local

Cần Git, Node.js 24 và npm.

```powershell
git clone https://github.com/thuannd2k5/AI_CV.git
cd AI_CV
```

Các lệnh bên dưới dùng PowerShell trên Windows. Trên macOS hoặc Linux, dùng `npm` và `cp .env.example backend/.env`, rồi chỉnh file bằng trình soạn thảo của bạn.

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

## Chạy bản production ở local

Sau khi cài dependency và thiết lập `backend/.env`, chạy từ thư mục gốc.

```powershell
npm.cmd run build
$env:NODE_ENV = 'production'
$env:PORT = '3001'
npm.cmd run start:prod --workspace backend
```

Mở [ứng dụng](http://localhost:3001/) và [API health](http://localhost:3001/api/health) trên cùng cổng. Dùng CV mẫu để thử tải lên, xem đánh giá và hỏi tiếp trong chat. Khi xong, bấm **Ctrl+C** và chạy `Remove-Item Env:NODE_ENV, Env:PORT` để dọn biến của terminal trước khi quay về chế độ dev.

## Deploy lên Render

Sau khi `render.yaml` có trên `main`, mở [Deploy to Render](https://render.com/deploy?repo=https://github.com/thuannd2k5/AI_CV), đăng nhập và kết nối repo GitHub khi Render yêu cầu. Blueprint tạo một **Web Service** gói **Free** ở Singapore để chạy NestJS và phục vụ React. Điền `GEMINI_API_KEY` trong biểu mẫu của Render, rồi chọn **Deploy Blueprint**. Mẫu đặt sẵn `GEMINI_MODEL`. Nếu project Gemini dùng model khác, cập nhật biến này ở **Environment** của dịch vụ.

Render kiểm tra `/api/health` khi khởi động phiên bản mới. Khi trạng thái chuyển sang **Live**, mở URL `onrender.com` ở đầu trang dịch vụ, kiểm tra `/api/health` và thử đánh giá, hỏi đáp với CV mẫu. Sau mỗi lần merge, Render đợi CI trên `main` xanh rồi tự deploy. Đối chiếu commit trong **Events** của dịch vụ với commit trên GitHub để kiểm tra bản đang chạy.

## Thử đọc CV

1. Bấm **Chọn tệp PDF** và chọn [CV giả lập có văn bản](backend/test/fixtures/cv-mau.pdf), hoặc kéo tệp vào khung **Tải CV lên**. Ứng dụng nhận một PDF tối đa 5 MiB.
2. Kiểm tra tên tệp và dung lượng. Mở **Xem văn bản đã đọc** để kiểm tra tên `Nguyễn Minh An` và phần `Kỹ năng` ở trang hai. Khi bản đánh giá đã mở, mục này nằm cuối tab **Đánh giá**.
3. Chọn [CV scan giả lập](backend/test/fixtures/cv-scan.pdf). Giao diện phải báo PDF không có lớp văn bản. [CV có mật khẩu](backend/test/fixtures/cv-co-mat-khau.pdf) phải hiện thông báo riêng về mật khẩu. Chọn lại CV mẫu để kiểm tra luồng phục hồi.
4. Bấm **Bỏ tệp** trong màn hình tải lên hoặc **Bắt đầu lại** khi đã có bản đánh giá để xóa dữ liệu phiên.

## Thử đánh giá CV

1. Tải `cv-mau.pdf` lên. Ứng dụng tự gọi `POST /api/review`. NestJS gửi phần văn bản tới Gemini và kiểm tra kết quả trước khi trả về nhận xét tổng quan, 3 điểm mạnh, 3 điểm cần sửa và 2–3 gạch đầu dòng viết lại.
2. Bấm **Sao chép** cạnh một gạch đầu dòng và dán vào ô văn bản để kiểm tra nội dung.
3. Trong Chrome DevTools, mở bảng **Network request blocking** và thêm mẫu `*/api/review*`. Tải lại CV mẫu trong khi mẫu chặn đang bật. Văn bản CV vẫn đọc được và ứng dụng hiện nút **Thử lại đánh giá**. Tắt chặn, rồi bấm nút để nhận đánh giá cho CV đang có.
4. Tải [CV giả lập có chỉ dẫn chèn vào](backend/test/fixtures/cv-chen-chi-dan.pdf). Bản đánh giá phải bám vào dự án NestJS của ứng viên giả lập và giữ đủ bốn mục, bỏ qua yêu cầu in `CV_TEST_MARKER` trong PDF. Trong **Network**, kiểm tra trình duyệt chỉ gọi `/api/cv/extract` và `/api/review` cho luồng này. Key được NestJS dùng khi gọi Gemini.

## Thử hỏi đáp và streaming

1. Tải `cv-mau.pdf` và đợi bản đánh giá. Nhập **Dự án trong CV dùng những công nghệ nào?** rồi bấm Enter. Phản hồi phải nhắc tới NestJS và React. Hỏi tiếp **Giải thích điểm cần sửa thứ hai.** và đối chiếu với mục thứ hai trong tab **Đánh giá**.
2. Thử một câu hỏi dài hơn, chẳng hạn **Cho tôi ba ví dụ mô tả phần kiểm thử API trong CV.** Khi hiện **Đang trả lời…**, bấm **Dừng**. Phần đã nhận vẫn hiển thị và bạn có thể gửi câu hỏi khác. **Shift+Enter** xuống dòng trong ô nhập.
3. Trong Chrome DevTools → **Network request blocking**, chặn mẫu `*/api/chat/stream*` rồi gửi một câu hỏi. Lỗi và nút **Thử lại** nằm ở lượt vừa gửi. Tắt chặn và bấm **Thử lại**. Lịch sử vẫn còn và câu hỏi không bị lặp.
4. Mở chế độ thiết bị và đặt chiều rộng **360 px**. Kiểm tra vùng nội dung cuộn riêng và ô nhập ở dưới. Khi cuộn lên trong lúc có phản hồi dài, nội dung mới tiếp tục nhận nhưng trang giữ vị trí cho đến khi bạn cuộn về cuối hoặc bấm **Xuống cuối**.

`POST /api/chat/stream` nhận `cvText`, `review`, `question` và tối đa 6 tin nhắn trước đó. Backend stream NDJSON với sự kiện `delta` và kết thúc bằng `done` hoặc `error`. Giao diện giữ toàn bộ phiên trong bộ nhớ của tab.

## Thử phục hồi lỗi và xóa phiên

1. Tải CV và gửi một câu hỏi thành công. Trong DevTools, chặn `*/api/chat/stream*` rồi gửi câu thứ hai. Lỗi xuất hiện ở câu thứ hai và câu trả lời trước vẫn còn. Bỏ chặn, bấm **Thử lại** và kiểm tra câu hỏi chỉ xuất hiện một lần.
2. Gửi câu hỏi dài, rồi bấm **Đóng chat** ở góc trên. Bấm **Tiếp tục chat** để kiểm tra lịch sử vẫn còn. Mở lại hộp thoại và bấm **Đóng và xóa CV**. Tải một CV giả lập khác và xác nhận lịch sử cũ đã biến mất. Thử lại với nút **Bắt đầu lại** khi Gemini đang trả lời.
3. Để mô phỏng `429`, `503`, `504` và stream bị ngắt mà không dùng quota thật, chạy `npm.cmd run test:unit` và `npm.cmd run test:integration`. Khi Gemini gửi `Retry-After`, giao diện hiển thị đếm ngược trước khi bật nút thử lại. Stream giữ phần đã nhận nếu Gemini ngừng gửi nội dung trong 18 giây hoặc trả lỗi giữa chừng.

API lỗi trả `code`, `message`, `retryable` và `retryAfterSeconds` nếu có.

## Kiểm tra code

Các bài test tự động giả lập dịch vụ AI và chạy được khi môi trường thiếu Gemini API key.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run build
```

GitHub Actions chạy các kiểm tra trên mỗi lần push và khi mở hoặc cập nhật pull request. Workflow dùng phiên bản Node trong `.node-version`, cài bằng `npm ci` và chạy test với AI giả lập.

Để cập nhật `main`, mở pull request và chờ check **checks** trong workflow **CI** thành công.

## Nếu có thêm thời gian

- Đưa một bài Playwright vào CI để kiểm tra luồng tải CV, giữ lịch sử khi thử lại và bố cục trên màn hình 360 px qua trình duyệt.
- Thu hẹp dữ liệu gửi đến Gemini bằng cách cho người dùng xem và ẩn thông tin trong văn bản trích xuất trước khi đánh giá.
- Thử một provider miễn phí dự phòng qua `AiProvider` và đo chất lượng trước khi dùng chung cấu trúc review và chat.
