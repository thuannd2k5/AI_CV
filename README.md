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

4. Mở [trang React](http://localhost:5173) và bấm **Kiểm tra kết nối API**. Trình duyệt mở `/api/health` trên cổng 5173 và hiện `{"status":"ok"}`. Có thể kiểm tra HTTP 200 trực tiếp bằng PowerShell.

   ```powershell
   curl.exe -i http://localhost:5173/api/health
   ```

## Kiểm tra code

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run build
```
