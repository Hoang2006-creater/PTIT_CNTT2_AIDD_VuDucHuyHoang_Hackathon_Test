# PLAN.md — Kế hoạch triển khai PawCare Clinic (AIDD Hackathon 01)

Kế hoạch chia nhỏ theo thứ tự phụ thuộc từ nền tảng dữ liệu -> API từng nghiệp vụ -> ghép nối giao diện React -> phản biện mã agent -> kiểm thử và bàn giao. Sau mỗi task bắt buộc kiểm tra `git diff --stat` và chỉ đánh dấu `PASS` khi đã chạy kiểm thử thật.

---

## Biểu đồ phụ thuộc tổng quan

```text
T1 (Database & Entity)
 ├──> T2 (Danh sách & lọc đơn)
 ├──> T3 (Tạo đơn)
 ├──> T4 (Huỷ đơn)
 └──> T5 (Đổi lịch & tính phí) ──> T6 (Lưu lịch sử đổi lịch)
 └──> T7 (Hoàn tất đơn với PAW10) ──> T8 (Báo cáo ngày)
         │
         ▼
      T9 (Kết nối React theo từng vấn đề: VĐ1 -> VĐ2 -> VĐ3)
         │
         ▼
      T10 (Phản biện sample-agent.diff) ──> T11 (Kiểm thử tổng thể & bàn giao)
```

---

## Task 1: Database, Entity, Repository và hạ tầng xử lý lỗi — [PASS]

- **Phụ thuộc:** Không (nền tảng cho toàn bộ Backend).
- **Phạm vi:**
  - Nạp `pawcare-clinic/database/init.sql` vào MySQL `pawcare_db` (giữ nguyên 9 đơn mẫu, không chỉnh sửa dữ liệu mẫu).
  - Tạo các enum/entity/repository/exception trong `pawcare-clinic/backend/src/main/java/com/pawcare/`:
    - `model/KennelType.java` (`SMALL`, `LARGE` kèm đơn giá `200000`, `250000`).
    - `model/StayStatus.java` (`BOOKED`, `CANCELLED`, `COMPLETED`).
    - `model/Stay.java` (ánh xạ bảng `stays`, bổ sung `rescheduleCount`, `totalFee`, `voucherCode`, `discountAmount`, `finalPrice` với giá trị mặc định an toàn).
    - `model/RescheduleLog.java` (ánh xạ bảng `reschedule_logs` với khóa ngoại `stay_id`).
    - `repository/StayRepository.java`, `repository/RescheduleLogRepository.java`.
    - `exception/ApiException.java` và `exception/GlobalExceptionHandler.java` trả JSON `{"error": "..."}`.
    - Helper/config đọc `pawcare.today` (`PAWCARE_TODAY`, mặc định `2026-12-20`) và hàm parse ngày nghiêm ngặt `YYYY-MM-DD`.
- **Tiêu chí hoàn thành:**
  - Backend khởi động thành công tại cổng `8080`, Hibernate tạo/cập nhật bảng `reschedule_logs` và các cột bổ sung của `stays` mà không làm mất/sai lệch 9 đơn mẫu.
  - `GET /api/health` trả `{"ok": true, "today": "2026-12-20"}`.
- **Cách kiểm chứng:**
  - Chạy Backend, truy vấn MySQL kiểm tra `SELECT COUNT(*) FROM stays` (= 9) và `DESCRIBE stays; DESCRIBE reschedule_logs;`.
  - Gọi `GET http://localhost:8080/api/health`.
  - Chạy `git diff --stat` xác nhận không sửa `init.sql` và không có tệp thừa.

---

## Task 2: Danh sách và lọc đơn lưu trú (`GET /api/stays`) — [PASS]

- **Phụ thuộc:** Task 1.
- **Phạm vi:**
  - `service/StayService.java`: phương thức `listStays(String status, String petName)` xử lý `trim`, tìm gần đúng không phân biệt hoa/thường theo `petName`, kiểm tra hợp lệ `status`, sắp xếp `id ASC`.
  - `controller/StayController.java`: endpoint `GET /api/stays`.
  - `dto/StayResponse.java` (nếu tách DTO để định dạng JSON rõ ràng, ổn định).
- **Tiêu chí hoàn thành:**
  - `GET /api/stays` trả đủ 9 đơn mẫu.
  - `GET /api/stays?petName=%20milo%20` trả về đơn #1 `Milo`.
  - `GET /api/stays?status=BOOKED` trả về đúng các đơn `BOOKED`.
  - `GET /api/stays?status=INVALID` trả `400` với `{"error": "..."}`.
- **Cách kiểm chứng:**
  - Gọi `curl` / `Invoke-RestMethod` cho 4 trường hợp trên và kiểm tra HTTP status + JSON trả về.

---

## Task 3: Tạo đơn lưu trú mới (`POST /api/stays`) — [PASS]

- **Phụ thuộc:** Task 1, Task 2.
- **Phạm vi:**
  - `dto/CreateStayRequest.java`.
  - `service/StayService.java`: `createStay(CreateStayRequest)` kiểm tra `petName`, `ownerName`, `kennelType`, `checkInDate >= TODAY`, `1 <= nights <= 30`, kiểm tra công suất `< 4` đơn `BOOKED` theo `(checkInDate, kennelType)`, tính `totalPrice`, lưu DB.
  - `controller/StayController.java`: endpoint `POST /api/stays` trả `201 Created`.
- **Tiêu chí hoàn thành:**
  - Tạo đơn hợp lệ trả `201` với `totalPrice` đúng công thức và lưu được vào DB.
  - Chặn ngày `< 2026-12-20`, ngày sai định dạng, `nights` ngoài `1..30`, trường rỗng -> `400`.
  - Chặn tạo đơn `SMALL` ngày `2026-12-26` (đầy 4/4) -> `409`.
  - Cho phép tạo đơn `LARGE` ngày `2026-12-26` (0/4) -> `201`.
- **Cách kiểm chứng:**
  - Gọi `POST /api/stays` với ca thành công và toàn bộ ca lỗi biên; kiểm tra lại bằng `GET /api/stays`.

---

## Task 4: Huỷ đơn lưu trú (`POST /api/stays/{id}/cancel`) — [PASS]

- **Phụ thuộc:** Task 1, Task 2.
- **Phạm vi:**
  - `service/StayService.java`: `cancelStay(Long id)` kiểm tra tồn tại (`404`), chỉ cho huỷ khi `status == BOOKED` (`409`), cập nhật `CANCELLED`.
  - `controller/StayController.java`: endpoint `POST /api/stays/{id}/cancel`.
- **Tiêu chí hoàn thành:**
  - Huỷ đơn `BOOKED` thành công (`200`), trạng thái đổi sang `CANCELLED` và giải phóng chỗ chuồng.
  - Huỷ đơn #4 (`CANCELLED`) hoặc #5 (`COMPLETED`) trả `409` `{"error": "..."}`.
  - Huỷ đơn không tồn tại (`id=999`) trả `404` `{"error": "..."}`.
- **Cách kiểm chứng:**
  - Gọi `POST /api/stays/{id}/cancel` cho đơn `BOOKED`, đơn đã `CANCELLED`, đơn `COMPLETED`, và `id` không tồn tại.

---

## Task 5: Đổi lịch và tính phí (`POST /api/stays/{id}/reschedule`) — [PASS]

- **Phụ thuộc:** Task 1, Task 4.
- **Phạm vi:**
  - `dto/RescheduleRequest.java`, `dto/RescheduleResponse.java`.
  - `service/StayService.java`: `rescheduleStay(Long id, RescheduleRequest)` kiểm tra tồn tại (`404`), `status == BOOKED` (`409`), `rescheduleCount < 2` (`409`), `newDate` chuẩn `YYYY-MM-DD`, `newDate >= TODAY`, `newDate != oldDate` (`400`), kiểm tra công suất `< 4` theo `(newDate, stay.kennelType)` (`409`), tính phí `0%` (`daysBefore >= 3`), `15%` (`1..2`), `30%` (`0`) dựa trên `ChronoUnit.DAYS.between(today, stay.checkInDate)`.
  - `controller/StayController.java`: endpoint `POST /api/stays/{id}/reschedule`.
- **Tiêu chí hoàn thành:**
  - Đơn #1 (`2026-12-25`) đổi lịch chịu phí `0%` (`0`).
  - Đơn #2 (`2026-12-22`) đổi lịch chịu phí `15%` (`90000`).
  - Đơn #3 (`2026-12-20`) đổi lịch chịu phí `30%` (`150000`).
  - Chặn lần đổi thứ 3 (`409`), chặn đầy 4 chỗ cùng loại (`409`), chặn đổi ngày quá khứ/trùng ngày (`400`).
- **Cách kiểm chứng:**
  - Gọi `POST /api/stays/{id}/reschedule` cho đủ 3 mức phí, ca chặn lần 3 và ca đầy 4 chỗ cùng loại (`SMALL` sang `2026-12-26`).

---

## Task 6: Lưu lịch sử đổi lịch và API tra cứu (`GET /api/stays/{id}/reschedule-logs`) — [PASS]

- **Phụ thuộc:** Task 5.
- **Phạm vi:**
  - Đặt `@Transactional` cho `StayService.rescheduleStay`, lưu `RescheduleLog(stay, oldDate, newDate, fee)` vào `reschedule_logs` và trả danh sách lịch sử thật trong `RescheduleResponse`.
  - `service/StayService.java`: `getRescheduleLogs(Long stayId)` kiểm tra đơn tồn tại (`404`), trả danh sách `RescheduleLog` theo `id ASC`.
  - `controller/StayController.java`: endpoint `GET /api/stays/{id}/reschedule-logs`.
- **Tiêu chí hoàn thành:**
  - Mỗi lần đổi lịch thành công ghi đúng 1 dòng trong `reschedule_logs` khớp `oldDate`, `newDate`, `fee`.
  - `GET /api/stays/{id}/reschedule-logs` trả đúng toàn bộ lịch sử đã đổi (hoặc `[]` nếu chưa đổi).
- **Cách kiểm chứng:**
  - Đổi lịch 1 đơn 2 lần, kiểm tra response đổi lịch, gọi `GET /api/stays/{id}/reschedule-logs` và kiểm tra trực tiếp bảng `reschedule_logs` trong MySQL.

---

## Task 7: Hoàn tất đơn với mã `PAW10` (`POST /api/stays/{id}/complete`) — [PASS]

- **Phụ thuộc:** Task 1, Task 5.
- **Phạm vi:**
  - `dto/CompleteStayRequest.java`.
  - `service/StayService.java`: `completeStay(Long id, CompleteStayRequest)` kiểm tra tồn tại (`404`), `status == BOOKED` (`409`), kiểm tra `voucherCode` (`null`/rỗng -> không giảm; `PAW10` yêu cầu `nights >= 2` -> giảm `10%` trên `totalPrice`; mã sai hoặc đơn 1 đêm -> `400`), tính `finalPrice = totalPrice - discountAmount + totalFee`, cập nhật `COMPLETED`.
  - `controller/StayController.java`: endpoint `POST /api/stays/{id}/complete`.
- **Tiêu chí hoàn thành:**
  - Hoàn tất đơn #2 (3 đêm, `totalPrice = 600000`) với `PAW10`: `discountAmount = 60000`, `finalPrice = 600000 - 60000 + totalFee`, `status = COMPLETED`.
  - Từ chối mã sai (`SALE50`) và từ chối đơn 1 đêm dùng `PAW10` với `400`.
  - Từ chối hoàn tất lại đơn đã `COMPLETED`/`CANCELLED` với `409`.
- **Cách kiểm chứng:**
  - Gọi `POST /api/stays/{id}/complete` cho cả 4 ca trên và đối chiếu kết quả JSON + DB.

---

## Task 8: Báo cáo công suất và doanh thu theo ngày (`GET /api/reports/daily`) — [PASS]

- **Phụ thuộc:** Task 1, Task 7.
- **Phạm vi:**
  - `dto/DailyReportResponse.java`.
  - `service/ReportService.java` (hoặc trong `StayService`): `getDailyReport(String rawDate)` parse ngày nghiêm ngặt (mặc định `TODAY` nếu bỏ trống), tính công suất `SMALL`/`LARGE` (booked/capacity=4/available), đếm số đơn theo trạng thái và tổng hợp `completedRevenue`, `bookedRevenue`, `totalFee`, `totalDiscount`.
  - `controller/ReportController.java` (hoặc `StayController`): endpoint `GET /api/reports/daily?date=YYYY-MM-DD`.
- **Tiêu chí hoàn thành:**
  - Báo cáo ngày `2026-12-26` (dữ liệu mẫu) trả đúng `SMALL: 4/4 (available 0)`, `LARGE: 0/4 (available 4)`, `bookedRevenue = 800000`.
  - Báo cáo ngày `2026-12-29` phản ánh chính xác số đơn/doanh thu thực tế sau các thao tác đổi lịch/hoàn tất.
  - Ngày sai định dạng trả `400` `{"error": "..."}`.
- **Cách kiểm chứng:**
  - Gọi `GET /api/reports/daily?date=2026-12-26`, `GET /api/reports/daily?date=2026-12-29` và `GET /api/reports/daily?date=invalid`.

---

## Task 9: Kết nối giao diện React theo từng vấn đề

- **Phụ thuộc:** Task 2–8.
- **Phạm vi:** `pawcare-clinic/frontend/src/App.jsx`, `pawcare-clinic/frontend/src/styles.css` (và tách helper API nếu cần, giữ gọn gàng).
  - **Bước 9.1 (Vấn đề 1) — [PASS]:** Ghép `GET /api/stays` (tải danh sách & lọc theo tên/trạng thái), `POST /api/stays` (tạo đơn), `POST /api/stays/{id}/cancel` (huỷ đơn).
  - **Bước 9.2 (Vấn đề 2) — [PASS]:** Thêm thao tác Đổi lịch (chọn `newDate` -> gọi `POST /api/stays/{id}/reschedule`) và Xem lịch sử đổi lịch (`GET /api/stays/{id}/history` & `/reschedule-logs`).
  - **Bước 9.3 (Vấn đề 3) — [PASS]:** Thêm thao tác Hoàn tất đơn (nhập `loyaltyCode` tuỳ chọn -> gọi `POST /api/stays/{id}/complete`, hiển thị `discount`/`finalAmount`) và ghép `GET /api/reports/daily?date=...` hiển thị công suất & doanh thu ngày.
- **Tiêu chí hoàn thành:**
  - Không còn dữ liệu mock hay nút `notifyNotConnected`.
  - Toàn bộ thao tác hoạt động qua API thật và hiển thị đúng thông báo thành công / lỗi `{"error": "..."}` từ Backend.
  - `npm.cmd run build` tại `pawcare-clinic/frontend/` thành công không lỗi.
- **Cách kiểm chứng:**
  - Chạy `npm.cmd run build` trong `pawcare-clinic/frontend/`.
  - Kiểm thử trực tiếp trên giao diện `http://localhost:5173` kết nối Backend `http://localhost:8080`.

---

## Task 10: Phản biện mã agent (`sample-agent.diff`) — [PASS]

- **Phụ thuộc:** Task 5, Task 6 (đã đối chiếu với bản triển khai thật).
- **Phạm vi:** Điền Mục 5 của `submission.md` dựa trên phân tích `sample-agent.diff` (tuyệt đối không sửa `sample-agent.diff`).
- **Tiêu chí hoàn thành:**
  - Trình bày đủ 4 lỗi trọng yếu trong bảng Mục 5 (vị trí dòng, hậu quả thực tế, cách sửa đúng).
  - `git diff sample-agent.diff` rỗng.
- **Cách kiểm chứng:**
  - Rà soát lại từng dòng trích dẫn trong `submission.md` với `sample-agent.diff` và chạy `git status`.

---

## Task 11: Kiểm thử tổng thể, thu thập bằng chứng thật và bàn giao — [API/BUILD/GIT PASS | BROWSER UI CHƯA KIỂM THỦ CÔNG]

- **Phụ thuộc:** Task 1–10.
- **Phạm vi:**
  - Chạy unit/integration test Backend (`gradle test` nếu có Gradle trong môi trường) và chạy bộ kiểm thử thật qua HTTP trên dữ liệu mẫu vừa reset từ `init.sql`.
  - Chạy `npm.cmd run build` ở `pawcare-clinic/frontend/`.
  - Ghi đầy đủ bằng chứng chạy thật vào `submission.md` (Mục 1, 2, 3, 4, 5, 6) và thông tin thí sinh/môi trường.
  - Rà soát `git status`, `git log --oneline`, `git diff --stat`, đảm bảo không commit `.env`, `backend/build/`, `backend/.gradle/`, `frontend/node_modules/`.
- **Tiêu chí hoàn thành:**
  - Tất cả ca kiểm thử chính và ca biên của Vấn đề 1, 2, 3 đều `PASS` với bằng chứng chạy thật.
  - `submission.md` hoàn chỉnh, không còn placeholder.
  - Lịch sử Git sạch, commit rõ ràng theo từng bước, sẵn sàng push lên GitHub repository.
- **Cách kiểm chứng:**
  - Chạy lại bộ kiểm thử API + `npm.cmd run build` + `git status` + `git log --oneline`.
