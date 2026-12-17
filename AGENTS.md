# AGENTS.md — Quy ước dự án PawCare Clinic (AIDD Hackathon 01)

Tài liệu này quy định các nguyên tắc bắt buộc cho mọi tác vụ phát triển, kiểm thử và bàn giao trong repository PawCare Clinic. Mọi quy ước đều phải kiểm chứng được qua mã nguồn, cấu hình, kết quả chạy thật hoặc lịch sử Git.

---

## 1. Công nghệ và cấu hình bắt buộc

- **Backend:** Java 17+, Spring Boot 3.x, Gradle, chạy tại cổng `8080` (`pawcare-clinic/backend`).
- **Database:** MySQL 8, tên cơ sở dữ liệu `pawcare_db` (`pawcare-clinic/database/init.sql`).
- **Frontend:** React 18 + Vite 5, chạy tại cổng `5173` (`pawcare-clinic/frontend`), proxy `/api` sang `http://localhost:8080`.
- **Ngày hệ thống (`TODAY`):** Lấy từ biến môi trường `PAWCARE_TODAY` (cấu hình qua `pawcare.today` trong `application.properties`), mặc định là `2026-12-20`.
- **Kiểm chứng:**
  - `application.properties` giữ `server.port=8080` và `pawcare.today=${PAWCARE_TODAY:2026-12-20}`.
  - `GET /api/health` trả về `{"ok": true, "today": "2026-12-20"}` khi không ghi đè `PAWCARE_TODAY`.
  - `vite.config.js` giữ `port: 5173` và proxy `/api` -> `http://localhost:8080`.

## 2. Bảo mật, dữ liệu mẫu và phạm vi sửa đổi

- **Tuyệt đối không mở, đọc, in ra terminal/log hoặc commit tệp `.env`.** Chỉ tham khảo `pawcare-clinic/.env.example`.
- **Không sửa `sample-agent.diff`.** Tệp này chỉ dùng để đọc và phản biện ở Vấn đề 4.
- **Không sửa 9 đơn mẫu** trong `pawcare-clinic/database/init.sql` (giữ nguyên dữ liệu khởi tạo cho các ca kiểm thử).
- **Không tạo lại dự án** từ đầu và **không tạo Git repository lồng nhau** bên trong `pawcare-clinic/`.
- **Không sửa ngoài phạm vi task:** Mỗi task chỉ thay đổi các tệp liên quan trực tiếp đến yêu cầu của task đó. Không refactor diện rộng hoặc thêm tính năng ngoài đặc tả (`docs/SPEC.md`).

## 3. Quy ước đặt tên

- Toàn bộ **tên tệp, class, interface, enum, biến, hàm/method, endpoint, JSON field và cột database** viết bằng **tiếng Anh**, rõ nghĩa, nhất quán:
  - Java class/enum/interface: `PascalCase` (vd: `Stay`, `StayStatus`, `RescheduleLog`, `StayService`, `StayController`).
  - Java method/field & JSON field: `camelCase` (vd: `petName`, `checkInDate`, `rescheduleCount`, `totalFee`, `finalPrice`).
  - Database table/column: `snake_case` (vd: `stays`, `reschedule_logs`, `pet_name`, `check_in_date`, `reschedule_count`, `total_fee`).
  - React component/file: `PascalCase` cho component hoặc giữ đúng cấu trúc hiện có (`App.jsx`, `styles.css`).
- Ngôn ngữ giao diện (UI label/thông báo) và tài liệu (`docs/`, `submission.md`) có thể dùng tiếng Việt rõ ràng, nhất quán với starter kit.

## 4. Kiến trúc và phân tách trách nhiệm

- **Backend xử lý toàn bộ nghiệp vụ chính:**
  - Kiểm tra hợp lệ dữ liệu đầu vào (ngày chuẩn `YYYY-MM-DD`, số đêm `1..30`, loại chuồng `SMALL`/`LARGE`, trạng thái hợp lệ).
  - Tính giá lưu trú, kiểm tra công suất 4 chuồng/loại/ngày, tính phí đổi lịch theo `TODAY`, lưu lịch sử đổi lịch, áp dụng mã giảm giá `PAW10`, chuyển trạng thái đơn và tổng hợp báo cáo ngày.
  - Sử dụng `@Transactional` cho các thao tác ghi nhiều bảng (đặc biệt là đổi lịch + lưu `reschedule_logs`).
- **Frontend sử dụng API thật, không mock dữ liệu:**
  - Mọi danh sách, lọc, tạo, huỷ, đổi lịch, xem lịch sử, hoàn tất đơn và báo cáo ngày phải gọi trực tiếp `/api/...` của Backend.
  - Không hardcode mảng dữ liệu mẫu trong React; hiển thị trực tiếp thông báo lỗi trả về từ Backend.

## 5. Chuẩn phản hồi lỗi API

- Mọi lỗi nghiệp vụ hoặc dữ liệu đầu vào từ Backend phải trả về JSON thống nhất theo định dạng:
  ```json
  {"error": "<mô tả lỗi rõ ràng>"}
  ```
- Sử dụng đúng mã HTTP:
  - `400 Bad Request`: dữ liệu đầu vào không hợp lệ (trường rỗng, ngày sai định dạng hoặc trong quá khứ, trạng thái lọc không hợp lệ, mã voucher sai hoặc không đủ điều kiện).
  - `404 Not Found`: không tìm thấy đơn lưu trú theo `id`.
  - `409 Conflict`: vi phạm trạng thái hoặc ràng buộc nghiệp vụ (đầy 4 chuồng cùng loại, huỷ/đổi/hoàn tất đơn không ở trạng thái `BOOKED`, vượt quá 2 lần đổi lịch).
- Cài đặt `@RestControllerAdvice` (`GlobalExceptionHandler`) để bảo đảm không trả stack trace thô ra client.

## 6. Quy tắc về ngày hệ thống (`TODAY`)

- Không thay đổi giá trị mặc định `2026-12-20` của `PAWCARE_TODAY` trong `application.properties` hay `.env.example`.
- Mọi phép tính ngày ở Backend (chặn đặt/đổi về quá khứ, tính số ngày trước ngày nhận chuồng để áp phí đổi lịch) phải lấy `TODAY` từ bean/config `pawcare.today`, tuyệt đối không gọi trực tiếp `LocalDate.now()` cho logic nghiệp vụ.

## 7. Quy tắc kiểm thử, bằng chứng và Git

- **Không làm giả bằng chứng kiểm thử:** Mọi kết quả trong `submission.md` hoặc báo cáo task phải là đầu ra thật từ lần chạy thực tế (`curl`/HTTP request, `gradle test`, `npm run build`, trình duyệt).
- **Chỉ đánh dấu `PASS` khi đã chạy kiểm thử thật** và kết quả khớp hoàn toàn với tiêu chí chấp nhận trong `docs/SPEC.md`.
- **Kiểm tra sau mỗi task:**
  - Chạy `git diff --stat` và `git status` để rà soát đúng phạm vi thay đổi, bảo đảm không có `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`.
  - Commit theo từng bước nhỏ, thông điệp commit rõ ràng (Conventional Commits: `chore:`, `docs:`, `feat:`, `fix:`, `test:`).
