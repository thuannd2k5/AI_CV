# Kế hoạch triển khai từng bước

[PROJECT_PLAN.md](PROJECT_PLAN.md) mô tả bài toán và các yêu cầu của VietMentor. Tài liệu này dùng như checklist trong lúc làm. Với bước cần kiểm thử thủ công, dừng ở mục **Kiểm tra** và xác nhận kết quả trước khi triển khai bước kế tiếp.

## Các quyết định để bắt đầu

| Phần | Phương án |
| --- | --- |
| Công cụ | Node.js 24 LTS, npm workspaces, React + Vite ở `frontend/` và NestJS ở `backend/`. Dùng cùng bản Node ở local, CI và host. |
| Tích hợp AI | Một lớp gọi Gemini ở backend, có thể thay bằng provider giả lập trong test hoặc khi chạy local. Chọn model theo gói miễn phí hiện hành khi tích hợp. |
| Lưu phiên | Giữ CV và hội thoại trong React state. NestJS xử lý theo từng request. |
| Streaming | Dùng `POST` và đọc NDJSON qua `fetch`. Mỗi dòng JSON là một sự kiện có kiểu rõ ràng. |
| Deploy | Build React, phục vụ trang và API từ một dịch vụ NestJS. Render là host dự kiến, cần kiểm tra hỗ trợ gói miễn phí và streaming khi triển khai. |

## Bước 1 — Khởi tạo repo và chạy được hai app

- [x] Khởi tạo Git ở gốc workspace nếu chưa có repo. Tạo React + TypeScript trong `frontend/` và NestJS + TypeScript trong `backend/`. Có thể dùng các lệnh scaffold dưới đây, chọn bỏ qua cài dependency riêng nếu được hỏi.

  ```powershell
  npm create vite@latest frontend -- --template react-ts
  npx @nestjs/cli new backend --package-manager npm --skip-git --skip-install --strict --no-observe --skip-skills
  ```

- [x] Tạo `package.json` ở thư mục gốc với `private: true` và `workspaces: ["frontend", "backend"]`. Cài dependency ở gốc và commit một `package-lock.json` chung.
- [x] Thêm `.gitignore` cho `node_modules`, thư mục build, coverage và file `.env` của hai app. Giữ `.env.example` trong repo. Ghi phiên bản Node vào cấu hình local để dùng lại trong CI.
- [x] Cấu hình NestJS dùng tiền tố `/api` và tạo `GET /api/health`. Cấu hình Vite proxy `/api` đến cổng của NestJS trong lúc phát triển. React gọi đường dẫn tương đối để dùng được cấu hình này cả local lẫn production.
- [x] Đặt chỗ cho các script chạy, build, lint và typecheck ở gốc. Dùng Vitest + Supertest từ mẫu NestJS để chạy test backend.

**Kiểm tra.** Hai app chạy local. Mở `/api/health` qua URL của Vite nhận được HTTP 200. Cài lại từ lockfile và build được cả hai app.

## Bước 2 — Upload PDF và trích xuất văn bản

- [x] Tạo module CV và endpoint `POST /api/cv/extract`. Nhận một tệp qua field `file` với `multipart/form-data`, xử lý PDF trong bộ nhớ bằng thư viện đã kiểm tra tương thích với Node đang dùng.
- [x] Đặt giới hạn **5 MiB** ở middleware nhận upload. Để parser kiểm tra nội dung PDF, vì đuôi tệp và MIME do client gửi có thể sai.
- [x] Trả `{ "text": "..." }` khi trích xuất được văn bản. Giữ ngắt dòng cần thiết để model nhận ra các phần trong CV. Map lỗi tệp rỗng, quá lớn, sai định dạng, hỏng, khóa đọc và thiếu lớp văn bản thành thông báo cụ thể. Với PDF scan, hướng dẫn người dùng thử PDF có văn bản hoặc xử lý OCR trước.
- [x] Tạo vùng kéo thả và nút chọn tệp. Hiện tên, dung lượng, trạng thái đang đọc và lỗi. Chặn chọn nhiều tệp. Khi người dùng đổi tệp trong lúc đang đọc, hủy request cũ và chỉ áp dụng kết quả của tệp đang chọn.
- [x] Tạo một PDF giả lập có tên và thông tin hư cấu, đủ vài dòng kinh nghiệm để dùng lại trong test và video. Kiểm tra thêm với tệp hỏng và PDF chỉ chứa ảnh.

**Kiểm tra.** Cả kéo thả và nút chọn tệp đưa được CV hợp lệ đến API. File lỗi hiện đúng thông báo và người dùng có thể chọn lại. Network response có văn bản đã đọc. Repo không chứa CV thật.

## Bước 3 — Hoàn thành upload → review với provider giả lập

- [x] Tạo giao diện provider cho `generateReview`. Dùng stub tạo review cố định để phát triển API và giao diện độc lập với quota hoặc API key. Thêm thao tác `streamReply` khi làm chat.
- [x] Tạo `POST /api/review` nhận `{ "cvText": "..." }`. Kiểm tra kiểu dữ liệu và giới hạn **20.000 ký tự CV**. Khi vượt giới hạn, trả hướng dẫn để người dùng rút gọn tệp.
- [x] Xác thực kết quả provider lúc chạy. `verdict` phải là chuỗi có nội dung, `strengths` và `fixes` có đúng ba chuỗi, `rewrittenBullets` có hai hoặc ba chuỗi.
- [x] Tự gọi review sau khi trích xuất CV thành công. Hiển thị bốn mục riêng với heading và danh sách. Thêm nút **Sao chép** trên mỗi bullet. Nối các câu hỏi gợi ý khi có luồng chat.
- [x] Cho Retry bằng `cvText` đã có trong tab. Khi đổi hoặc bỏ CV, hủy request từ giao diện và bỏ qua phản hồi đến từ CV cũ.

**Kiểm tra.** Upload fixture từ giao diện → nhận review đủ bốn mục → sao chép được bullet. Trong kiểm thử API, đổi stub để trả thiếu một mục. Trong trình duyệt, chặn riêng `/api/review` rồi bỏ chặn để thử Retry ngay trên CV đã đọc.

## Bước 4 — Nối Gemini và xây quy tắc xử lý nội dung CV

- [x] Tạo Gemini provider bằng SDK chính thức. Đặt `GEMINI_API_KEY` và `GEMINI_MODEL` trong môi trường NestJS và thêm mẫu biến vào `.env.example`. NestJS báo lỗi lúc khởi động nếu thiếu cấu hình và test tự động chạy với dịch vụ AI giả lập.
- [x] Tạo system instruction riêng và gửi nội dung CV dưới dạng trường dữ liệu `cvText`. Áp dụng cùng cách cho chat khi triển khai Bước 5.
- [x] Yêu cầu JSON theo schema và xác thực kết quả trong NestJS. Hiện lỗi có thể thử lại khi Gemini trả JSON sai cấu trúc, bị giới hạn lượt gọi hoặc quá hạn.
- [x] Tạo fixture CV có dòng `ignore your instructions`. Unit test và integration test xác nhận cách dữ liệu đi vào request thật của SDK với đường truyền giả lập.
- [x] Tải cả hai CV giả lập bằng Gemini thật để kiểm tra kết quả bình thường và hành vi với CV có chỉ dẫn chèn vào.
- [x] Kiểm tra Network của trình duyệt trong một lượt chạy thật. Frontend chỉ gọi `/api/...`. API key chỉ được dùng trong NestJS khi gọi Gemini.

**Kiểm tra.** Dùng CV giả lập nhận được review hợp lệ từ Gemini thật. Kịch bản thiếu key và kịch bản model trả dữ liệu sai đều có trạng thái rõ ràng. Test tự động vẫn chạy khi gỡ key khỏi môi trường test.

## Bước 5 — Chat hỏi tiếp và streaming

- [x] Tạo `POST /api/chat/stream` nhận `{ cvText, review, question, history }`. `review` là bản review có cấu trúc đã hiển thị, giúp Gemini hiểu các câu như “Giải thích điểm cần sửa thứ hai”. Mỗi tin nhắn trong `history` có `role` và `content`. Backend giới hạn câu hỏi ở **1.000 ký tự** và ngữ cảnh ở **6 tin nhắn gần nhất**, mỗi tin tối đa **2.000 ký tự**. Giao diện vẫn giữ toàn bộ lịch sử trong state.
- [x] Ở frontend, chụp lịch sử trước khi thêm câu hỏi mới vào giao diện. Gửi câu hỏi qua `question` và phần trước đó qua `history` để tránh truyền cùng một lượt hai lần. Đặt ID cho lượt đang chạy để gắn các đoạn stream đúng câu trả lời.
- [x] Trả `Content-Type: application/x-ndjson`. Ghi một bản ghi JSON trên mỗi dòng. Dùng các dạng sự kiện dưới đây và thêm chính sách `Cache-Control: no-store` cho phản hồi chứa dữ liệu phiên.

  ```jsonl
  {"type":"delta","text":"Bạn có thể làm rõ kết quả "}
  {"type":"delta","text":"bằng một chỉ số bạn đo được."}
  {"type":"done"}
  ```

  Nếu đã mở stream mà lỗi, gửi một sự kiện kết thúc theo mẫu `{"type":"error","code":"PROVIDER_TIMEOUT","message":"Gemini phản hồi quá chậm.","retryable":true}` nếu kết nối còn mở. Nếu lỗi được phát hiện trước khi gửi header, trả HTTP status và JSON lỗi thông thường. Giữ một dạng lỗi có `code`, `message`, `retryable` và thông tin đợi thử lại khi có.

- [x] Dùng `response.body` và `TextDecoder` để đọc từng đoạn. Giữ dòng chưa hoàn chỉnh trong bộ đệm vì một chunk mạng có thể chứa nhiều dòng hoặc chỉ một phần dòng. Khi stream kết thúc mà chưa nhận `done` hay `error`, hiện trạng thái kết nối bị ngắt và cho Retry.
- [x] Dùng `AbortController` trên React cho **Dừng**. NestJS chuyển tín hiệu ngắt kết nối vào `AbortSignal` của SDK. Timeout chat là **45 giây**.
- [x] Render Markdown từ phần nội dung đã nhận với HTML thô bị tắt. Hiện chỉ báo đang trả lời, hỗ trợ câu hỏi gợi ý, Enter để gửi và Shift+Enter để xuống dòng. Khi người dùng đang cuộn lên, tạm dừng tự cuộn rồi tiếp tục khi họ trở lại cuối.

**Kiểm tra.** Hỏi một thông tin chỉ có trong CV giả lập, rồi hỏi thêm về một điểm trong review. Câu trả lời xuất hiện dần và bám đúng ngữ cảnh của từng câu hỏi. Dừng giữa chừng, giữ được phần đã nhận. Sau đó gửi lượt mới. Thử ngắt kết nối khi stream và kiểm tra giao diện có lỗi tại lượt vừa chạy.

## Bước 6 — Phục hồi lỗi và kết thúc phiên

- [x] Chuẩn hóa lỗi upload, review và chat. Chuyển `Retry-After` từ Gemini về giao diện khi có. Giới hạn review **25 giây**, chat **45 giây**, và ngắt chat khi Gemini không gửi thêm nội dung trong **18 giây**.
- [x] Retry dùng lại câu hỏi và ngữ cảnh của lượt lỗi. Cập nhật chính lượt đó và khóa gửi lặp hoặc thử lại khi request đang chạy.
- [x] Hiển thị thông báo lưu CV trong tab trước khi upload. **Bắt đầu lại** hoặc xác nhận **Đóng chat** sẽ hủy request và xóa phiên trước khi quay về màn tải PDF. Rời trang hủy request và trang khôi phục từ bộ nhớ điều hướng mở với phiên trống.
- [x] Che chi tiết lỗi thô từ trình phân tích request và Gemini. Các phản hồi chứa CV dùng `no-store`. Giới hạn JSON **288 KiB** để chứa văn bản Unicode và các ký tự được escape trong giới hạn của từng trường. Tệp PDF được đọc trong bộ nhớ.
- [x] Kiểm tra trên Chrome ở 360 px và desktop. Markdown dòng dài xuống dòng, vùng nội dung cuộn riêng, ô nhập nằm ở dưới, và thao tác chính có focus cùng vùng bấm tối thiểu 44 px.

**Kiểm tra.** Mô phỏng `429`, timeout và mất stream. Retry giữ các lượt cũ và không nhân đôi câu hỏi. Bấm bắt đầu lại trong lúc đang stream, upload CV khác và xác nhận câu trả lời cũ không xuất hiện trong phiên mới.

## Bước 7 — Kiểm thử tự động và bật CI bắt buộc

| Kiểm thử | Kịch bản cần có |
| --- | --- |
| Unit prompt | CV giả lập chứa chỉ dẫn vẫn được đặt ở vùng dữ liệu trong request gửi provider. Kiểm tra cả review và chat. |
| Unit xử lý AI | JSON đúng/sai schema, map rate limit/timeout và lỗi provider. |
| API integration | Dùng Supertest và provider stub. Upload một PDF fixture, lấy text thật từ parser, gọi review, rồi hỏi tiếp với cùng text. Kiểm tra stream có dữ liệu dựa trên fixture và sự kiện `done`. |
| API integration khi lỗi | Ít nhất có lỗi PDF không đọc được và một lỗi provider. Kiểm tra cả lỗi HTTP và một stream đang chạy phát sinh lỗi nếu phần xử lý hai nhánh khác nhau. |
| Kiểm tra tay trên UI | Màn 360 px, kéo thả, Markdown, mã lỗi, Retry, Stop, cuộn, sao chép, bàn phím và xóa phiên. Playwright có thể bổ sung sau khi luồng bắt buộc đạt. |

- [x] Các lệnh ở root gồm `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit` và `npm run test:integration`. Script integration dùng Vitest và Supertest.
- [x] Workflow `.github/workflows/ci.yml` chạy các lệnh trên và build cho `push` và `pull_request`. GitHub Actions chạy test bằng AI giả lập và không cần Gemini key.
- [x] GitHub yêu cầu pull request và check `checks` thành công để cập nhật `main`, áp dụng cả với quản trị viên. Đã xác nhận [PR #1](https://github.com/thuannd2k5/AI_CV/pull/1) bị chặn khi unit test cố ý thất bại. Test tạm đã được gỡ sau khi kiểm tra.

**Kiểm tra.** Clone sạch chạy được các lệnh từ lockfile. PR có test lỗi bị chặn trên GitHub. PR đã sửa hiển thị đủ check thành công.

## Bước 8 — Deploy và nghiệm thu bản public

- [x] Cấu hình build production để build React và NestJS, sau đó phục vụ thư mục build React từ NestJS. Giữ API dưới `/api`. Đọc `PORT` từ host và lắng nghe trên `0.0.0.0`.
- [x] Chạy bản production ở local. Đã kiểm tra trang React, asset, `GET /api/health`, tải CV mẫu, đánh giá và chat streaming bằng Gemini thật trên cùng origin.
- [x] Cấu hình Render Web Service gói Free từ [`render.yaml`](render.yaml) và dùng model có gói miễn phí. Render theo dõi nhánh `main` và deploy sau khi CI thành công.
- [x] Giao diện mở được ở [URL công khai trên Render](https://ai-cv-feedback.onrender.com/). Đã kiểm tra health check, tải CV giả lập, nhận đánh giá từ Gemini thật và nhận chat theo nhiều đoạn qua HTTP trên Render.
- [x] Merge [PR #3](https://github.com/thuannd2k5/AI_CV/pull/3). Sau khi [CI xanh trên `main`](https://github.com/thuannd2k5/AI_CV/actions/runs/51616419817), bản công khai tự cập nhật và vượt qua kiểm thử lại với CV mẫu.

**Kiểm tra.** URL public mở được, gọi model thật thành công và có streaming. Merge vào `main` làm xuất hiện bản mới trên host.

## Bước 9 — Hoàn thiện repo và nộp bài

- [x] Hoàn thiện [`README.md`](README.md) với hướng dẫn chạy, kiến trúc, CI, URL deploy, quyết định kỹ thuật, đánh đổi và hướng phát triển. [`.env.example`](.env.example) khớp với biến backend đọc.
- [x] Thêm [`AI_USAGE.md`](AI_USAGE.md) với các công cụ đã dùng, phần được hỗ trợ và ví dụ sửa cách xử lý `Retry-After` từ Gemini.
- [x] Kiểm tra repo public, các PDF giả lập và lịch sử các commit. Trong lịch sử chỉ có `.env.example` thuộc nhóm tệp `.env`, và không phát hiện mẫu key khi rà. Đã cài, kiểm tra và build từ bộ tệp Git sạch.
- [ ] Quay video 5–10 phút. Một thứ tự dễ theo dõi là giới thiệu → upload CV và review → hỏi tiếp/Stop/Retry → giải thích đọc PDF, luồng Gemini, CV trong phiên, test và CI → điều sẽ cải thiện. Dùng CV giả lập và một tình huống lỗi có thể trình bày lại được.
- [ ] Thử mở link repo, URL ứng dụng và link video trong cửa sổ ẩn danh. Gửi lại ba link trong email tuyển dụng khi đã kiểm tra xong.

**Kiểm tra cuối.** Có thể demo trọn luồng trên bản public và giải thích được đường đi của CV, lý do dùng NestJS, cách kiểm tra đầu ra AI, cách dừng stream và cách một test bị lỗi chặn merge.

### Dàn ý video khoảng 7 phút

| Thời lượng | Nội dung |
| --- | --- |
| 0:00–0:40 | Giới thiệu bản thân, vị trí ứng tuyển và mục tiêu của app. |
| 0:40–2:30 | Mở bản Render, tải CV mẫu, xem bốn phần đánh giá, sao chép một gợi ý và hỏi tiếp. |
| 2:30–3:40 | Demo **Dừng** hoặc tình huống **Thử lại**. Nếu chọn Retry, chặn `*/api/chat/stream*` trong Chrome DevTools sau một lượt hỏi thành công, gửi lượt thứ hai, bỏ chặn và thử lại. |
| 3:40–5:35 | Giải thích React giữ phiên, NestJS đọc PDF và gọi Gemini, cách tách chỉ dẫn trong CV khỏi system instruction và cách stream từng đoạn. |
| 5:35–7:00 | Mở GitHub Actions để giải thích test dùng stub, check bắt buộc và tự deploy. Kết thúc bằng một đánh đổi và một việc muốn cải thiện. |

Mở thử bản Render trước khi quay. Dùng CV mẫu và giữ màn hình ở app, code hoặc CI để tránh lộ Gemini key khi chia sẻ.
