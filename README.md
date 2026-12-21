# AI CV Feedback Chatbot

Dự án take-home VietMentor sử dụng React, Vite, TypeScript và NestJS. Phạm vi và thiết kế nằm trong [kế hoạch dự án](PROJECT_PLAN.md). Các việc cần làm tiếp nằm trong [kế hoạch triển khai](IMPLEMENTATION_PLAN.md).

## Chạy local

Cần Node.js 24 và npm. Chạy các lệnh sau trong thư mục gốc của repo.

1. Cài dependency theo lockfile.

   ```powershell
   npm.cmd ci
   ```

2. Mở terminal thứ nhất để chạy NestJS.

   ```powershell
   npm.cmd run dev:backend
   ```

3. Mở terminal thứ hai để chạy React qua Vite.

   ```powershell
   npm.cmd run dev:frontend
   ```

4. Mở [trang React](http://localhost:5173). Có thể kiểm tra kết nối giữa Vite và NestJS bằng lệnh sau. Kết quả là HTTP 200 và `{"status":"ok"}`.

   ```powershell
   curl.exe -i http://localhost:5173/api/health
   ```

## Thử đọc CV

1. Bấm **Chọn tệp PDF** và chọn [CV giả lập có văn bản](backend/test/fixtures/cv-mau.pdf), hoặc kéo tệp vào khung **Tải CV lên**. Ứng dụng nhận một PDF tối đa 5 MiB.
2. Kiểm tra tên tệp và dung lượng. Khi hiện **Đã đọc văn bản trong CV**, mở **Xem văn bản đã đọc** để kiểm tra tên `Nguyễn Minh An` và phần `Kỹ năng` ở trang hai.
3. Chọn [CV scan giả lập](backend/test/fixtures/cv-scan.pdf). Giao diện phải báo PDF không có lớp văn bản. [CV có mật khẩu](backend/test/fixtures/cv-co-mat-khau.pdf) phải hiện thông báo riêng về mật khẩu. Chọn lại CV mẫu để kiểm tra luồng phục hồi.
4. Bấm **Bỏ tệp** để xóa tệp và văn bản khỏi màn hình.

## Kiểm tra code

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run build
```
