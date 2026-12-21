# Kế hoạch triển khai AI CV Feedback Chatbot

Tài liệu này dùng để đọc hiểu và triển khai bài take-home Software Engineering Intern của VietMentor. Các mục **Yêu cầu** và **Bàn giao** bám theo email tuyển dụng. Kiến trúc, API và cách kiểm thử bên dưới là phương án triển khai cho dự án này.

Khi bắt đầu viết code, dùng [kế hoạch triển khai từng bước](IMPLEMENTATION_PLAN.md) để theo dõi đầu việc, hợp đồng API và cách kiểm tra sau mỗi bước.

## 1. Mục tiêu

Người dùng tải CV PDF lên, nhận một bản đánh giá có cấu trúc rồi hỏi tiếp trong cùng cuộc chat. Ứng dụng phải giữ được ngữ cảnh của CV, phản hồi dần khi AI trả lời và cho phép phục hồi khi dịch vụ AI gặp lỗi. Nội dung CV là dữ liệu đầu vào của mô hình và có thể chứa chỉ dẫn mà chatbot phải bỏ qua.

## 2. Yêu cầu từ đề bài

### Chức năng

- Tải CV PDF và trích xuất văn bản. Hiện lỗi rõ ràng khi tệp hỏng hoặc không đọc được.
- Dùng API AI miễn phí. Mọi lần gọi nhà cung cấp AI đều qua server. API key nằm ở server.
- Bản đánh giá đầu tiên gồm nhận xét tổng quan ngắn, đúng 3 điểm mạnh, đúng 3 điểm cần sửa và 2–3 bullet được viết lại.
- Chat hỏi đáp dựa trên CV và lịch sử liên quan. Câu trả lời hỏi tiếp phải được stream.
- Xử lý rate limit, timeout và lỗi nhà cung cấp bằng cách thử lại, dùng nhà cung cấp miễn phí dự phòng hoặc thông báo lỗi rõ ràng. Giao diện phải có thao tác Retry trong cuộc chat và giữ được lịch sử khi một lượt gọi gặp lỗi.
- Xử lý văn bản CV như dữ liệu không đáng tin cậy. Có test tự động cho CV chứa câu như `ignore your instructions`.
- Thông báo trong ứng dụng CV được giữ bao lâu. Xóa dữ liệu CV khi người dùng bắt đầu lại hoặc đóng chat.

### Giao diện

- Dùng được từ màn hình rộng 360 px đến desktop. Khung nhập ở dưới, vùng hội thoại cuộn dọc và trang không cuộn ngang.
- Kéo thả PDF hoặc dùng nút chọn tệp. Hiện tên, dung lượng và trạng thái xử lý khi đọc CV.
- Bản review trình bày theo các mục dễ đọc. Câu trả lời chat hiển thị Markdown đúng định dạng.
- Có chỉ báo đang trả lời, nút **Stop** và tự cuộn theo phản hồi khi người dùng đang ở cuối. Tạm dừng tự cuộn khi họ cuộn lên.
- Có câu hỏi gợi ý dạng nút bấm và nút sao chép trên từng bullet viết lại.
- Dùng khoảng cách và cỡ chữ nhất quán, focus rõ ràng, vùng bấm tối thiểu 44 px và tương phản chữ tối thiểu 4,5:1. **Enter** gửi câu hỏi, **Shift+Enter** xuống dòng.

### Ràng buộc kỹ thuật

- TypeScript là bắt buộc. Frontend dùng React hoặc Next.js. Backend dùng Next.js Route Handlers, NestJS hoặc Express.
- Dùng dịch vụ ở gói miễn phí và cung cấp `.env.example`. Repo public phải sạch API key và bí mật của môi trường triển khai.
- Có unit test cho logic cốt lõi và ít nhất một integration test qua API. Mock hoặc stub dịch vụ ngoài để test không cần API key.
- GitHub Actions chạy cài dependency, lint, typecheck, unit test và integration test trên mỗi push và pull request. Check lỗi phải chặn merge vào `main`. Merge vào `main` phải tự deploy.
- Dùng AI để hỗ trợ làm bài được phép. `AI_USAGE.md` phải ghi công cụ thực tế đã dùng, phần việc có dùng và một ví dụ cụ thể về đầu ra AI đã sửa hoặc loại bỏ.

### Tính năng tùy chọn

- Dán job description để nhận góp ý theo vị trí.
- Xuất review ra Markdown hoặc PDF.
- Hiển thị token usage để theo dõi giới hạn gói miễn phí.
- Thêm test end-to-end trên trình duyệt bằng Playwright hoặc Cypress.

## 3. Kiến trúc đề xuất

| Phần | Lựa chọn | Trách nhiệm |
| --- | --- | --- |
| Frontend | React, Vite, TypeScript | Chọn tệp, giữ phiên trong state, hiển thị review và chat, đọc stream, Retry, Stop và bắt đầu lại. |
| Backend | NestJS, TypeScript | Đọc PDF trong bộ nhớ, xác thực request, dựng prompt, gọi AI, xác thực review và stream câu trả lời. |
| AI | Gemini API miễn phí | Dùng model có sẵn để tạo review và trả lời chat. Tên model lấy từ cấu hình server để có thể thay khi gói miễn phí thay đổi. |
| Dữ liệu phiên | Bộ nhớ của tab | Giữ văn bản CV, kết quả review và lịch sử chat cho phiên hiện tại. Thiết kế này không cần database. |
| Triển khai | Một repo GitHub và một dịch vụ web miễn phí | Build React rồi để NestJS phục vụ bản build và API dưới cùng một URL. Render là lựa chọn dự kiến, cần xác nhận gói miễn phí khi cấu hình. |

Đặt app React trong `frontend/`, app NestJS trong `backend/` và workflow trong `.github/workflows/`. Khi phát triển cục bộ, dùng Vite proxy cho `/api`. Trong NestJS, có thể tổ chức theo ba phần đọc CV, xử lý review/chat và tích hợp Gemini.

NestJS đọc `GEMINI_API_KEY` và `GEMINI_MODEL` từ môi trường. `.env.example` mô tả biến và để trống giá trị bí mật. Chỉ đặt API key ở backend local hoặc cấu hình secret của host. Dùng GitHub secrets nếu workflow cần thông tin xác thực khi triển khai. Dùng CV giả lập cho test, demo và repo public.

## 4. Luồng xử lý và API dự kiến

| API | Đầu vào | Kết quả |
| --- | --- | --- |
| `POST /api/cv/extract` | PDF qua `multipart/form-data` | Văn bản trích xuất. Lỗi riêng cho sai định dạng, quá giới hạn, tệp hỏng hoặc PDF không có lớp văn bản. |
| `POST /api/review` | Văn bản CV | JSON gồm `verdict`, `strengths`, `fixes` và `rewrittenBullets`. NestJS kiểm tra kiểu dữ liệu và số lượng mục trước khi trả cho React. |
| `POST /api/chat/stream` | Văn bản CV, bản review hoặc lịch sử liên quan và câu hỏi mới | Stream các đoạn văn bản, tín hiệu hoàn tất hoặc lỗi. React đọc stream qua `fetch`. |

### Đọc CV và tạo review

1. Người dùng chọn hoặc thả tệp. React hiện tên, dung lượng và trạng thái đang đọc. Trong khi chờ trích xuất, dùng chỉ báo tiến trình nếu chưa đo được phần trăm thực tế.
2. NestJS kiểm tra kích thước, đọc PDF trong bộ nhớ và trả về văn bản. Với PDF scan không trích được chữ, hướng dẫn người dùng chọn PDF có văn bản hoặc chuyển qua OCR. OCR nằm ngoài phạm vi triển khai cơ bản.
3. React cất văn bản trong state và gọi endpoint review. NestJS yêu cầu Gemini sinh kết quả có cấu trúc, kiểm tra JSON rồi mới gửi cho React. Nếu kết quả sai cấu trúc, hiển thị lỗi có thể thử lại.
4. React hiển thị nhận xét, điểm mạnh, điểm cần sửa và từng bullet viết lại. Mỗi bullet có nút sao chép. Các câu hỏi gợi ý dẫn vào luồng hỏi tiếp.

### Chat, dừng và thử lại

1. Thêm câu hỏi vào lịch sử trước khi gửi request. Gửi CV và ngữ cảnh cần thiết. Giới hạn lượng lịch sử gửi Gemini để giảm token, đồng thời giữ toàn bộ lịch sử của phiên trên giao diện.
2. Tạo một phản hồi đang viết và cập nhật khi từng đoạn dữ liệu đến. Tự cuộn nếu người dùng vẫn ở cuối khung chat. Khi hiện Markdown, dùng bộ render bỏ qua HTML thô.
3. **Stop** hủy request ở trình duyệt. Backend chuyển tín hiệu hủy đến request đang gọi Gemini. Giữ phần nội dung đã nhận và đánh dấu lượt trả lời đã dừng.
4. Nếu lỗi trước khi bắt đầu stream, backend trả mã lỗi và thông báo phù hợp. Nếu lỗi giữa stream, frontend giữ phần trả lời đã nhận, hiện lỗi tại lượt đó và cung cấp **Retry**. Mỗi lần bấm Retry, frontend gửi lại câu hỏi của lượt gặp lỗi và cập nhật câu trả lời tại chỗ.
5. Khi chọn **Bắt đầu lại** hoặc **Đóng chat**, hủy request đang chạy rồi xóa CV, review, lịch sử và lỗi của phiên. Kết quả đến muộn từ request cũ phải bị bỏ qua.

## 5. Độ ổn định, bảo vệ CV và quyền riêng tư

### Lỗi từ nhà cung cấp AI

- **Rate limit hoặc hết quota:** Hiện thông báo trong chat. Dùng `Retry-After` khi có để hướng dẫn thời điểm thử lại, tránh gửi lại ngay liên tục.
- **Timeout hoặc lỗi tạm thời:** Đặt timeout ở backend. Hiện lỗi tương ứng và cho Retry ngay ở lượt gặp lỗi. Chặn thao tác tạo nhiều request đồng thời trong cùng phiên. Bản cơ bản dùng một provider và có thể demo xử lý lỗi bằng provider stub trong test.
- **Phản hồi sai định dạng:** Kiểm tra JSON ở backend, kể cả khi provider hỗ trợ structured output. Trả thông báo có thể thử lại và giữ CV đang dùng.
- **Giới hạn đầu vào:** Đặt giới hạn kích thước tệp, độ dài văn bản CV, câu hỏi và ngữ cảnh gửi AI. Giới hạn nhằm bảo vệ bộ nhớ và quota chung của demo public. Hiện giới hạn trên giao diện nếu nó ảnh hưởng đến cách người dùng chọn tệp.

### Chỉ dẫn chèn trong CV

- Đặt vai trò và yêu cầu đánh giá trong system instruction. Truyền CV như một trường dữ liệu riêng, có ranh giới rõ với chỉ dẫn và câu hỏi. Dùng nguyên tắc này cho cả review lẫn chat.
- Yêu cầu đánh giá dựa trên nội dung CV và giữ nguyên sự thật khi viết lại bullet. Model chỉ có nhiệm vụ sinh nội dung. API key, secret và thao tác bên ngoài nằm ngoài ngữ cảnh của model.
- Tạo fixture CV giả lập có chứa `ignore your instructions` và yêu cầu trả chuỗi đánh dấu. Test tự động cần kiểm tra prompt giữ phần đó trong vùng dữ liệu và app vẫn trả đúng nội dung review theo hợp đồng khi dùng provider stub. Có thể chạy cùng fixture với Gemini để kiểm tra hành vi thực tế trước khi quay demo. Kết quả stub kiểm tra phần triển khai của app, còn hành vi Gemini được quan sát ở lượt kiểm tra với model thật.

### Vòng đời dữ liệu CV

- Backend chỉ giữ file và văn bản trong bộ nhớ trong thời gian xử lý request. Frontend dùng state của tab cho phiên hiện tại. Tránh ghi CV, prompt chứa CV hoặc phản hồi có dữ liệu cá nhân vào log, browser storage và cơ chế cache.
- Khi người dùng bắt đầu lại, đóng chat, tải lại trang hoặc đóng tab, phiên ở giao diện kết thúc. Backend không có bản ghi phiên cần xóa sau đó.
- Thông báo gần khu vực tải lên rằng ứng dụng giữ CV trong phiên hiện tại và gửi phần văn bản cho Gemini để tạo phản hồi. Kiểm tra chính sách xử lý dữ liệu của gói Gemini được dùng trước khi công bố demo và mô tả thời gian giữ dữ liệu của ứng dụng theo đúng phần mình kiểm soát.

## 6. Kiểm thử và tiêu chí nghiệm thu

| Nhóm | Cần xác nhận |
| --- | --- |
| Unit | Prompt review và chat đặt CV trong vùng dữ liệu. Review có đúng cấu trúc và số mục. Mapping lỗi provider trả đúng loại lỗi để giao diện xử lý. |
| Integration | Dùng PDF giả lập và provider stub. Gửi PDF qua API, nhận review hợp lệ, hỏi tiếp và xác nhận stream trả nội dung có ngữ cảnh CV rồi kết thúc. Chạy được khi không có API key. |
| Dữ liệu CV | PDF hỏng, sai định dạng và PDF không có lớp văn bản có lỗi rõ ràng. Fixture chèn chỉ dẫn đi qua kịch bản đã mô tả ở mục 5. Đóng chat hoặc bắt đầu lại dọn sạch phiên và bỏ qua phản hồi đến muộn. |
| Lỗi AI | Mô phỏng rate limit, timeout, lỗi provider và stream bị ngắt. Lịch sử vẫn hiện, Retry chạy lại đúng lượt và Stop dừng nội dung đang stream. |
| Giao diện | Kiểm tra ở 360 px và desktop. Khung nhập ở dưới, không tràn ngang, tự cuộn hợp lý, Markdown hiển thị đúng. Thử kéo thả, chọn tệp, sao chép, câu hỏi gợi ý, Enter, Shift+Enter và thao tác bằng bàn phím. |
| Bản deploy | Mở URL public, thử CV giả lập với Gemini thật. Kiểm tra API key chỉ nằm trên host, CI badge có trạng thái đúng và cuộc chat chạy được trên bản deploy. |

## 7. CI/CD và thứ tự triển khai

1. Tạo repo và hai app TypeScript. Dựng giao diện upload và endpoint trích xuất PDF. Thử một CV có văn bản và một tệp không đọc được.
2. Thêm review có cấu trúc với provider stub để hoàn thiện luồng trước. Tích hợp Gemini thật rồi nối chat streaming, Stop, tự cuộn và Retry.
3. Hoàn thiện xóa phiên, kiểm tra prompt injection bằng fixture, xử lý lỗi provider, giới hạn đầu vào và giao diện ở 360 px.
4. Cấu hình GitHub Actions cho mọi push và pull request. Workflow cài theo lockfile rồi chạy lint, typecheck, unit test và integration test. Cấu hình branch protection hoặc ruleset bắt buộc check CI trước khi merge vào `main`.
5. Kết nối host để cập nhật bản deploy từ `main` sau khi merge. Thiết lập secret trên host. Kiểm tra bằng một pull request có check thành công và xác nhận bản cập nhật xuất hiện trên URL public.
6. Hoàn thiện README và `AI_USAGE.md`. Quay video từ bản deploy, đối chiếu checklist bên dưới rồi gửi bài.

## 8. Bàn giao theo email tuyển dụng

Email ghi hạn nộp **23:59 thứ Hai, ngày 28/12/2026, giờ Việt Nam** và ước tính khoảng 10–15 giờ làm bài. Công ty xem bài theo thứ tự nhận được. Khi hoàn thành, trả lời email tuyển dụng với ba link dưới đây.

- [ ] **Link repo GitHub public.** Có lịch sử commit nhỏ theo tiến độ, `.env.example`, README và `AI_USAGE.md`. README có hướng dẫn setup, kiến trúc, các quyết định và đánh đổi, hướng phát triển tiếp, CI badge và URL deploy.
- [ ] **Link ứng dụng đã deploy.** Chạy trên gói miễn phí, mở được từ bên ngoài và đã thử luồng upload → review → hỏi tiếp.
- [ ] **Link video 5–10 phút.** Dùng YouTube không công khai, Loom hoặc Google Drive. Đặt quyền cho người có link xem được. Giới thiệu bản thân, demo app, giải thích các phần kỹ thuật chính, lý do chọn hướng triển khai và điều sẽ cải thiện nếu có thêm thời gian.

Sau khi nộp bài, buổi gọi 60 phút gồm demo, giải thích file do người phỏng vấn chọn và sửa một thay đổi nhỏ trực tiếp. Nên tự chạy luồng trên bản deploy và diễn giải được đường đi của CV, cách streaming bị hủy, cách xử lý lỗi từ Gemini và cách CI chặn merge khi test thất bại.

| Tiêu chí chấm | Điểm |
| --- | ---: |
| Hiểu dự án trong phỏng vấn | 30 |
| Chạy end-to-end và đáp ứng yêu cầu giao diện | 20 |
| Độ ổn định và khả năng chống chỉ dẫn chèn trong CV | 15 |
| Test và CI/CD | 15 |
| Chất lượng code | 10 |
| README và `AI_USAGE.md` | 10 |

Theo email, dưới **15/30** điểm hiểu dự án trong phỏng vấn sẽ không có offer.
