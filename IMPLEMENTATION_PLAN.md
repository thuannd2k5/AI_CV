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

- [ ] Tạo module CV và endpoint `POST /api/cv/extract`. Nhận một tệp qua field `file` với `multipart/form-data`, xử lý PDF trong bộ nhớ bằng thư viện đã kiểm tra tương thích với Node đang dùng.
- [ ] Đặt giới hạn tệp ngay ở middleware nhận upload. Có thể bắt đầu ở **5 MiB**, sau đó chỉnh dựa trên thử nghiệm. Để parser kiểm tra nội dung PDF, vì đuôi tệp và MIME do client gửi có thể sai.
- [ ] Trả `{ "text": "..." }` khi trích xuất được văn bản. Giữ ngắt dòng cần thiết để model nhận ra các phần trong CV. Map lỗi tệp rỗng, quá lớn, sai định dạng, hỏng, khóa đọc và thiếu lớp văn bản thành thông báo cụ thể. Với PDF scan, hướng dẫn người dùng thử PDF có văn bản hoặc xử lý OCR trước.
- [ ] Tạo vùng kéo thả và nút chọn tệp. Hiện tên, dung lượng, trạng thái đang đọc và lỗi. Chặn chọn nhiều tệp. Khi người dùng đổi tệp trong lúc đang đọc, hủy request cũ và chỉ áp dụng kết quả của tệp đang chọn.
- [ ] Tạo một PDF giả lập có tên và thông tin hư cấu, đủ vài dòng kinh nghiệm để dùng lại trong test và video. Kiểm tra thêm với tệp hỏng và PDF chỉ chứa ảnh.

**Kiểm tra.** Cả kéo thả và nút chọn tệp đưa được CV hợp lệ đến API. File lỗi hiện đúng thông báo và người dùng có thể chọn lại. Network response có văn bản đã đọc. Repo không chứa CV thật.

## Bước 3 — Hoàn thành upload → review với provider giả lập

- [ ] Tạo một interface provider với hai thao tác `generateReview` và `streamReply`. Ở bước này dùng stub tạo review cố định để phát triển API và giao diện độc lập với quota hoặc API key.
- [ ] Tạo `POST /api/review` nhận `{ "cvText": "..." }`. Dùng validation của NestJS cho kiểu dữ liệu và giới hạn độ dài. Chọn một giới hạn dễ kiểm thử, chẳng hạn **20.000 ký tự CV**. Khi vượt giới hạn, trả hướng dẫn rõ ràng để người dùng điều chỉnh tệp.
- [ ] Xác thực kết quả provider lúc chạy. `verdict` phải là chuỗi có nội dung, `strengths` và `fixes` có đúng ba chuỗi, `rewrittenBullets` có hai hoặc ba chuỗi. TypeScript giúp kiểm tra code khi build. JSON do provider trả về vẫn cần validate ở backend.
- [ ] Tự gọi review sau khi trích xuất CV thành công. Hiển thị bốn mục riêng với heading và danh sách. Thêm nút **Sao chép** trên mỗi bullet và câu hỏi gợi ý cho bước chat.
- [ ] Cho Retry review bằng `cvText` đã có trong phiên. Khi đổi CV, bắt đầu lại hoặc đóng chat, hủy request đang chạy và bỏ qua phản hồi đến từ phiên cũ.

**Kiểm tra.** Upload fixture từ giao diện → nhận review đủ bốn mục → sao chép được bullet. Đổi stub để trả thiếu một mục và kiểm tra frontend hiện lỗi, sau đó Retry mà không cần chọn lại PDF.

## Bước 4 — Nối Gemini và xây quy tắc xử lý nội dung CV

- [ ] Tạo Gemini provider bằng SDK chính thức. Đặt `GEMINI_API_KEY` và `GEMINI_MODEL` trong môi trường NestJS và thêm mẫu biến vào `.env.example`. Dùng provider giả lập qua cơ chế override trong test để test chạy khi thiếu key. Chế độ deploy phải dùng provider đã cấu hình và báo lỗi cấu hình rõ ràng khi thiếu biến.
- [ ] Tạo prompt review có system instruction mô tả vai trò, cấu trúc kết quả và yêu cầu giữ đúng dữ kiện CV. Truyền `cvText` trong trường dữ liệu riêng, có ranh giới rõ. Áp dụng cùng cách cho chat và giữ lịch sử hội thoại ở đúng vai trò.
- [ ] Nếu model được chọn hỗ trợ structured output, yêu cầu JSON theo schema. Giữ kiểm tra kết quả ở NestJS. Map JSON sai cấu trúc thành lỗi có thể thử lại.
- [ ] Tạo fixture CV có dòng `ignore your instructions`. Thêm unit test kiểm tra CV vẫn nằm trong phần dữ liệu, chỉ dẫn của ứng dụng giữ nguyên và review vẫn được kiểm tra schema. Chạy thêm fixture bằng Gemini thật để quan sát model có tiếp tục đánh giá CV đúng nhiệm vụ không.
- [ ] Kiểm tra Network của trình duyệt trong một lượt chạy thật. Frontend chỉ gọi `/api/...`. API key chỉ được dùng trong NestJS khi gọi Gemini.

**Kiểm tra.** Dùng CV giả lập nhận được review hợp lệ từ Gemini thật. Kịch bản thiếu key và kịch bản model trả dữ liệu sai đều có trạng thái rõ ràng. Test tự động vẫn chạy khi gỡ key khỏi môi trường test.

## Bước 5 — Chat hỏi tiếp và streaming

- [ ] Tạo `POST /api/chat/stream` nhận `{ cvText, review, question, history }`. `review` là bản review có cấu trúc đã hiển thị, giúp Gemini hiểu các câu như “Giải thích điểm cần sửa thứ hai”. Mỗi tin nhắn trong `history` có `role` và `content`. Kiểm tra các trường ở backend rồi giới hạn ngữ cảnh gửi đi. Chẳng hạn bắt đầu với **1.000 ký tự cho câu hỏi** và tối đa **6 tin nhắn gần nhất**, kèm giới hạn tổng độ dài. Giữ lịch sử giao diện trong state để người dùng vẫn xem được toàn bộ phiên.
- [ ] Ở frontend, chụp lịch sử trước khi thêm câu hỏi mới vào giao diện. Gửi câu hỏi qua `question` và phần trước đó qua `history` để tránh truyền cùng một lượt hai lần. Đặt ID cho lượt đang chạy để gắn các đoạn stream đúng câu trả lời.
- [ ] Trả `Content-Type: application/x-ndjson`. Ghi một bản ghi JSON trên mỗi dòng. Dùng các dạng sự kiện dưới đây và thêm chính sách `Cache-Control: no-store` cho phản hồi chứa dữ liệu phiên.

  ```jsonl
  {"type":"delta","text":"Bạn có thể làm rõ kết quả "}
  {"type":"delta","text":"bằng một chỉ số bạn đo được."}
  {"type":"done"}
  ```

  Nếu đã mở stream mà lỗi, gửi một sự kiện kết thúc theo mẫu `{"type":"error","code":"PROVIDER_TIMEOUT","message":"Gemini phản hồi quá chậm.","retryable":true}` nếu kết nối còn mở. Nếu lỗi được phát hiện trước khi gửi header, trả HTTP status và JSON lỗi thông thường. Giữ một dạng lỗi có `code`, `message`, `retryable` và thông tin đợi thử lại khi có.

- [ ] Dùng `response.body` và `TextDecoder` để đọc từng đoạn. Giữ dòng chưa hoàn chỉnh trong bộ đệm vì một chunk mạng có thể chứa nhiều dòng hoặc chỉ một phần dòng. Khi stream kết thúc mà chưa nhận `done` hay `error`, hiện trạng thái kết nối bị ngắt và cho Retry.
- [ ] Dùng `AbortController` trên React cho **Stop**. Ở NestJS, nghe tín hiệu ngắt kết nối, hủy lời gọi đang chạy đến Gemini nếu SDK hỗ trợ và dọn timer/listener khi hoàn tất. Nếu SDK đã chọn thiếu cơ chế hủy có thể kiểm tra được, dùng transport hỗ trợ `AbortSignal` cho request đó.
- [ ] Render Markdown từ phần nội dung đã nhận với HTML thô bị tắt. Hiện chỉ báo đang trả lời, hỗ trợ câu hỏi gợi ý, Enter để gửi và Shift+Enter để xuống dòng. Khi người dùng đang cuộn lên, tạm dừng tự cuộn rồi tiếp tục khi họ trở lại cuối.

**Kiểm tra.** Hỏi một thông tin chỉ có trong CV giả lập, rồi hỏi thêm về một điểm trong review. Câu trả lời xuất hiện dần và bám đúng ngữ cảnh của từng câu hỏi. Dừng giữa chừng, giữ được phần đã nhận. Sau đó gửi lượt mới. Thử ngắt kết nối khi stream và kiểm tra giao diện có lỗi tại lượt vừa chạy.

## Bước 6 — Phục hồi lỗi và kết thúc phiên

- [ ] Chuẩn hóa các mã lỗi của upload, review và chat. Với Gemini `429`, hiện lý do giới hạn và thời gian chờ nếu có `Retry-After`. Với timeout hoặc lỗi tạm thời, giữ lịch sử và hiện **Retry** ở lượt bị lỗi. Quy định timeout hữu hạn và thông báo khi stream không còn dữ liệu.
- [ ] Retry chat dùng lại câu hỏi và ngữ cảnh của lượt bị lỗi. Cập nhật câu trả lời trong chính lượt đó. Trong lúc một lượt chạy, chỉ mở một request chat từ phiên giao diện và chặn bấm gửi hoặc Retry lặp.
- [ ] Hiển thị thông báo gần chỗ upload rằng văn bản CV được gửi tới Gemini và app giữ phiên trong tab cho đến khi bắt đầu lại, đóng chat hoặc rời phiên. Khi bắt đầu lại hay đóng chat, hủy upload/review/chat đang chạy, xóa văn bản và lịch sử, rồi trở về màn hình chọn CV.
- [ ] Kiểm tra API key, prompt đầy đủ và nội dung CV không nằm trong log. Kiểm tra dữ liệu CV không đi vào `localStorage`, `sessionStorage`, cơ chế cache hay thư mục upload trên host. Đặt giới hạn request body phù hợp với đầu vào tiếng Việt và giới hạn dữ liệu do API chấp nhận.
- [ ] Đo các màn hình chính ở 360 px và desktop. Kiểm tra Markdown có dòng dài, focus qua bàn phím, vùng bấm 44 px, độ tương phản 4,5:1, ô nhập ở dưới và vùng hội thoại cuộn riêng.

**Kiểm tra.** Mô phỏng `429`, timeout và mất stream. Retry giữ các lượt cũ và không nhân đôi câu hỏi. Bấm bắt đầu lại trong lúc đang stream, upload CV khác và xác nhận câu trả lời cũ không xuất hiện trong phiên mới.

## Bước 7 — Kiểm thử tự động và bật CI bắt buộc

| Kiểm thử | Kịch bản cần có |
| --- | --- |
| Unit prompt | CV giả lập chứa chỉ dẫn vẫn được đặt ở vùng dữ liệu trong request gửi provider. Kiểm tra cả review và chat. |
| Unit xử lý AI | JSON đúng/sai schema, map rate limit/timeout và lỗi provider. |
| API integration | Dùng Supertest và provider stub. Upload một PDF fixture, lấy text thật từ parser, gọi review, rồi hỏi tiếp với cùng text. Kiểm tra stream có dữ liệu dựa trên fixture và sự kiện `done`. |
| API integration khi lỗi | Ít nhất có lỗi PDF không đọc được và một lỗi provider. Kiểm tra cả lỗi HTTP và một stream đang chạy phát sinh lỗi nếu phần xử lý hai nhánh khác nhau. |
| Kiểm tra tay trên UI | Màn 360 px, kéo thả, Markdown, mã lỗi, Retry, Stop, cuộn, sao chép, bàn phím và xóa phiên. Playwright có thể bổ sung sau khi luồng bắt buộc đạt. |

- [ ] Cấu hình các lệnh ở root để có thể chạy `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit` và `npm run test:integration`. Script integration dùng Vitest và Supertest.
- [ ] Tạo workflow `.github/workflows/ci.yml` cho `push` và `pull_request`, chạy những lệnh trên. Chạy CI khi môi trường không có Gemini key để kiểm tra stub thật sự độc lập với nhà cung cấp.
- [ ] Trên GitHub, chọn check của workflow làm check bắt buộc cho `main` và hạn chế push trực tiếp để luồng cập nhật đi qua pull request. Dùng một PR thử trên nhánh phụ, xác nhận check đỏ chặn merge rồi sửa cho xanh.

**Kiểm tra.** Clone sạch chạy được các lệnh từ lockfile. PR có test lỗi bị chặn trên GitHub. PR đã sửa hiển thị đủ check thành công.

## Bước 8 — Deploy và nghiệm thu bản public

- [ ] Cấu hình build production để build React và NestJS, sau đó phục vụ thư mục build React từ NestJS. Giữ API dưới `/api`. Đọc `PORT` từ host và dùng địa chỉ lắng nghe phù hợp cho dịch vụ web.
- [ ] Chạy bản production ở local trước. Kiểm tra trang React, `GET /api/health`, upload và chat chạy dưới cùng origin.
- [ ] Kiểm tra host và model còn có lựa chọn miễn phí phù hợp. Tạo dịch vụ kết nối repo, đặt build/start command và biến môi trường. Thiết lập tự deploy khi `main` cập nhật sau merge. Nếu dùng deploy hook, giữ hook trong secret và kích hoạt từ workflow khi check cho `main` thành công.
- [ ] Mở URL công khai từ trình duyệt khác. Chạy luồng với CV giả lập và Gemini thật. Xác nhận phản hồi xuất hiện theo từng đoạn trên host. Nếu reverse proxy đệm toàn bộ phản hồi, kiểm tra lại cấu hình streaming của host trước khi chốt demo.
- [ ] Merge một thay đổi nhỏ qua PR. Xác nhận bản public cập nhật đúng commit mà không cần deploy thủ công.

**Kiểm tra.** URL public mở được, gọi model thật thành công và có streaming. Merge vào `main` làm xuất hiện bản mới trên host.

## Bước 9 — Hoàn thiện repo và nộp bài

- [ ] Viết `README.md` gồm cách chạy local, cấu hình Gemini, kiến trúc, trạng thái CI, URL deploy, quyết định kỹ thuật, đánh đổi và việc sẽ làm tiếp. Cập nhật `.env.example` khớp với code.
- [ ] Viết `AI_USAGE.md` dựa trên việc thực tế đã làm. Ghi tên công cụ, phần được hỗ trợ và một ví dụ cụ thể có thể giải thích về code hoặc đề xuất AI đã sửa hoặc loại bỏ.
- [ ] Kiểm tra repo public chỉ có dữ liệu giả lập, không có secret trong các commit và tài liệu đủ cho người mới clone chạy được. Giữ các commit theo từng phần hoàn chỉnh trong quá trình làm.
- [ ] Quay video 5–10 phút. Một thứ tự dễ theo dõi là giới thiệu → upload CV và review → hỏi tiếp/Stop/Retry → giải thích đọc PDF, luồng Gemini, CV trong phiên, test và CI → điều sẽ cải thiện. Dùng CV giả lập và một tình huống lỗi có thể trình bày lại được.
- [ ] Thử mở link repo, URL ứng dụng và link video trong cửa sổ ẩn danh. Gửi lại ba link trong email tuyển dụng khi đã kiểm tra xong.

**Kiểm tra cuối.** Có thể demo trọn luồng trên bản public và giải thích được đường đi của CV, lý do dùng NestJS, cách kiểm tra đầu ra AI, cách dừng stream và cách một test bị lỗi chặn merge.
