# SPEC.md — Đặc tả kỹ thuật PawCare Clinic (AIDD Hackathon 01)

## 1. Tổng quan hệ thống

**PawCare Clinic** là ứng dụng web quản lý lịch lưu trú thú cưng gồm:
- **Backend:** Spring Boot 3 (Java 17+, Gradle), cổng `8080`, API prefix `/api`.
- **Database:** MySQL 8, database `pawcare_db`.
- **Frontend:** React + Vite, cổng `5173`, gọi API thật qua proxy `/api`.
- **Ngày hệ thống (`TODAY`):** Đọc từ biến môi trường `PAWCARE_TODAY` (cấu hình `pawcare.today`), mặc định `2026-12-20`. Endpoint kiểm tra sức khoẻ hiện có: `GET /api/health` -> `{"ok": true, "today": "2026-12-20"}`.
- **Định dạng lỗi thống nhất:** Mọi lỗi API trả về JSON `{"error": "<message>"}` kèm HTTP status phù hợp (`400`, `404`, `409`).

### 1.1. Quy ước dữ liệu & bảng giá nền tảng

| Hạng mục | Quy định |
|---|---|
| Loại chuồng (`kennelType`) | `SMALL`: `200,000` VND/đêm; `LARGE`: `250,000` VND/đêm |
| Công suất tối đa | `4` đơn ở trạng thái `BOOKED` cho mỗi cặp `(checkInDate, kennelType)` |
| Số đêm (`nights`) | Số nguyên từ `1` đến `30` |
| Định dạng ngày | Chuẩn ISO-8601 nghiêm ngặt `YYYY-MM-DD` (kiểm tra ngày hợp lệ theo lịch thực tế) |
| Trạng thái đơn (`status`) | `BOOKED`, `CANCELLED`, `COMPLETED` |
| Dữ liệu mẫu (`init.sql`) | Giữ nguyên 9 đơn mẫu ban đầu (#1..#9), không sửa đổi |

### 1.2. Mô hình dữ liệu (Database Schema)

- Bảng `stays` (kế thừa schema `init.sql` và bổ sung cột mặc định qua JPA `ddl-auto=update`, không làm thay đổi 9 dòng dữ liệu mẫu):
  - `id BIGINT AUTO_INCREMENT PRIMARY KEY`
  - `pet_name VARCHAR(100) NOT NULL`
  - `owner_name VARCHAR(100) NOT NULL`
  - `kennel_type VARCHAR(10) NOT NULL` (`SMALL` | `LARGE`)
  - `check_in_date DATE NOT NULL`
  - `nights INT NOT NULL`
  - `total_price INT NOT NULL`
  - `status VARCHAR(20) NOT NULL DEFAULT 'BOOKED'` (`BOOKED` | `CANCELLED` | `COMPLETED`)
  - `reschedule_count INT NOT NULL DEFAULT 0`
  - `total_fee INT NOT NULL DEFAULT 0`
  - `voucher_code VARCHAR(20) NULL`
  - `discount_amount INT NOT NULL DEFAULT 0`
  - `final_price INT NULL` (khi hoàn tất: `total_price - discount_amount + total_fee`; với đơn `COMPLETED` có sẵn như #5 Max có `final_price` null thì tính fallback = `total_price - discount_amount + total_fee`)
- Bảng `reschedule_logs`:
  - `id BIGINT AUTO_INCREMENT PRIMARY KEY`
  - `stay_id BIGINT NOT NULL` (FK tham chiếu `stays.id`)
  - `old_date DATE NOT NULL`
  - `new_date DATE NOT NULL`
  - `fee INT NOT NULL DEFAULT 0`
  - `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`

---

## 2. Vấn đề 1 — Quản lý đơn lưu trú (Danh sách, Lọc, Tạo đơn, Huỷ đơn)

### 2.1. Quy tắc nghiệp vụ

1. **Danh sách & Lọc đơn:**
   - Trả về danh sách đơn sắp xếp ổn định theo `id ASC`.
   - Lọc theo `petName` (tuỳ chọn): cắt khoảng trắng đầu/cuối (`trim`), tìm gần đúng không phân biệt hoa/thường (`LOWER(pet_name) LIKE LOWER('%keyword%')`). Nếu sau khi `trim` là rỗng thì bỏ qua bộ lọc.
   - Lọc theo `status` (tuỳ chọn): nếu có giá trị không rỗng sau `trim`, phải thuộc `{BOOKED, CANCELLED, COMPLETED}`; nếu sai trả `400 Bad Request`.
   - Có thể kết hợp đồng thời `petName` và `status`.
2. **Tạo đơn mới:**
   - `petName` và `ownerName`: bắt buộc, sau `trim` không rỗng, tối đa 100 ký tự.
   - `kennelType`: bắt buộc, chỉ nhận `SMALL` hoặc `LARGE`.
   - `checkInDate`: bắt buộc, định dạng `YYYY-MM-DD` hợp lệ, phải thoả `checkInDate >= TODAY`.
   - `nights`: bắt buộc, số nguyên trong khoảng `[1, 30]`.
   - Kiểm tra công suất: đếm số đơn `BOOKED` có cùng `checkInDate` và cùng `kennelType`; nếu `>= 4` thì từ chối với `409 Conflict`.
   - Backend tự tính `totalPrice = unitPrice * nights` (`SMALL`: 200000, `LARGE`: 250000), gán `status = BOOKED`, `rescheduleCount = 0`, `totalFee = 0`, `discountAmount = 0`.
3. **Huỷ đơn:**
   - Tìm đơn theo `id`; không tồn tại trả `404 Not Found`.
   - Chỉ cho phép huỷ đơn đang ở trạng thái `BOOKED`. Nếu đơn đã `CANCELLED` hoặc `COMPLETED` thì từ chối với `409 Conflict`.
   - Cập nhật `status = CANCELLED`, giải phóng 1 chỗ chuồng cho `(checkInDate, kennelType)` đó.

### 2.2. API Contract

- **Lấy danh sách & lọc:** `GET /api/stays?status={status}&petName={petName}`
  - `200 OK`: Mảng JSON các đối tượng `Stay`:
    ```json
    [
      {
        "id": 1,
        "petName": "Milo",
        "ownerName": "Nguyen Minh Anh",
        "kennelType": "SMALL",
        "checkInDate": "2026-12-25",
        "nights": 2,
        "totalPrice": 400000,
        "rescheduleCount": 0,
        "totalFee": 0,
        "voucherCode": null,
        "discountAmount": 0,
        "finalPrice": null,
        "status": "BOOKED"
      }
    ]
    ```
  - `400 Bad Request`: `{"error": "Invalid status filter"}`
- **Tạo đơn mới:** `POST /api/stays`
  - Request:
    ```json
    {
      "petName": "Corgi",
      "ownerName": "Le Minh",
      "kennelType": "SMALL",
      "checkInDate": "2026-12-24",
      "nights": 2
    }
    ```
  - `201 Created`: Trả về đối tượng `Stay` vừa tạo.
  - `400 Bad Request`: `{"error": "..."}` (thiếu/rỗng trường, `kennelType` sai, ngày sai hoặc `< TODAY`, `nights` ngoài `1..30`).
  - `409 Conflict`: `{"error": "Kennel capacity is full for this date and kennel type"}`
- **Huỷ đơn:** `POST /api/stays/{id}/cancel`
  - `200 OK`: Trả về đối tượng `Stay` với `"status": "CANCELLED"`.
  - `404 Not Found`: `{"error": "Stay not found"}`
  - `409 Conflict`: `{"error": "Only BOOKED stays can be cancelled"}`

### 2.3. Trường hợp biên

- Tìm kiếm `petName=" milo "` (có khoảng trắng thừa và chữ thường) -> khớp đơn #1 `Milo`.
- Lọc `status=INVALID` -> trả `400` kèm `{"error": "..."}`.
- Tạo đơn ngày `2026-12-19` (trước `TODAY=2026-12-20`) hoặc ngày không tồn tại `2026-02-30` -> trả `400`.
- Tạo đơn với `nights = 0` hoặc `nights = 31` -> trả `400`.
- Tạo đơn `SMALL` vào ngày `2026-12-26` (đã đủ 4 đơn `BOOKED` #6..#9) -> trả `409`.
- Tạo đơn `LARGE` vào ngày `2026-12-26` (mới có 0/4 đơn `LARGE`) -> thành công `201`.
- Huỷ đơn #4 (đang `CANCELLED`) hoặc đơn #5 (đang `COMPLETED`) -> trả `409`.
- Huỷ đơn `id=999` không tồn tại -> trả `404`.

### 2.4. Tiêu chí chấp nhận

- `GET /api/stays` trả đủ 9 đơn mẫu khi mới khởi tạo DB; lọc `" milo "` trả về đơn #1; lọc `status` sai trả `400`.
- `POST /api/stays` tạo đúng giá, lưu DB, chặn đầy 4 chuồng cùng loại trả `409`, vẫn cho đặt loại chuồng còn trống cùng ngày.
- `POST /api/stays/{id}/cancel` chuyển `BOOKED` -> `CANCELLED`, chặn huỷ lại/huỷ đơn đã hoàn tất bằng `409`.
- Giao diện React tải danh sách thật, lọc, tạo đơn, huỷ đơn và hiển thị lỗi rõ ràng từ API.

---

## 3. Vấn đề 2 — Đổi lịch có tính phí và lưu lịch sử

### 3.1. Quy tắc nghiệp vụ

1. **Điều kiện được đổi lịch:**
   - Đơn phải tồn tại (`404` nếu không).
   - Đơn phải ở trạng thái `BOOKED` (`409` nếu `CANCELLED` hoặc `COMPLETED`).
   - Số lần đổi hiện tại `rescheduleCount < 2` (tối đa 2 lần/đơn; lần thứ 3 bị chặn với `409`).
   - `newDate` phải là ngày hợp lệ chuẩn `YYYY-MM-DD` (`400` nếu sai).
   - `newDate >= TODAY` (`400` nếu đổi về quá khứ).
   - `newDate != stay.checkInDate` (`400` nếu trùng ngày nhận cũ).
   - Ngày nhận hiện tại của đơn không nằm trong quá khứ (`daysBefore = ChronoUnit.DAYS.between(TODAY, stay.checkInDate) >= 0`; nếu `< 0` trả `409`).
   - Công suất ngày mới cho **cùng loại chuồng** `(newDate, stay.kennelType)` ở trạng thái `BOOKED` phải `< 4` (`409` nếu đã đầy 4 chỗ).
2. **Công thức tính phí đổi lịch:**
   - Tính `daysBefore = ChronoUnit.DAYS.between(TODAY, stay.checkInDate)` (khoảng cách từ `TODAY` tới ngày nhận chuồng **hiện tại trước khi đổi**):
     - `daysBefore >= 3`: phí `0%` (`fee = 0`).
     - `1 <= daysBefore <= 2`: phí `15%` trên `totalPrice` (`fee = Math.round(totalPrice * 0.15)`).
     - `daysBefore == 0`: phí `30%` trên `totalPrice` (`fee = Math.round(totalPrice * 0.30)`).
   - Phí đổi lịch được cộng dồn vào `stay.totalFee` (`totalFee = totalFee + fee`).
3. **Lưu lịch sử đổi lịch (giao dịch nguyên tử `@Transactional`):**
   - Cập nhật `stay.checkInDate = newDate`, `stay.rescheduleCount += 1`, `stay.totalFee += fee`.
   - Ghi 1 bản ghi mới vào `reschedule_logs(stay_id, old_date, new_date, fee, created_at)`.
   - Cung cấp API truy vấn lịch sử đổi lịch của từng đơn theo thứ tự thời gian (`id ASC`).

### 3.2. API Contract

- **Đổi lịch đơn:** `POST /api/stays/{id}/reschedule`
  - Request:
    ```json
    {
      "newDate": "2026-12-29"
    }
    ```
  - `200 OK`:
    ```json
    {
      "stay": { "...": "đối tượng Stay đã cập nhật" },
      "fee": 90000,
      "history": [
        {
          "id": 1,
          "stayId": 2,
          "oldDate": "2026-12-22",
          "newDate": "2026-12-29",
          "fee": 90000,
          "createdAt": "2026-12-17T07:30:00"
        }
      ]
    }
    ```
  - `400 Bad Request`: `{"error": "..."}` (`newDate` sai định dạng, `< TODAY`, hoặc trùng ngày cũ).
  - `404 Not Found`: `{"error": "Stay not found"}`
  - `409 Conflict`: `{"error": "..."}` (không phải `BOOKED`, đã đổi 2 lần, hoặc ngày mới đầy 4 chỗ cùng loại chuồng).
- **Xem lịch sử đổi lịch:** `GET /api/stays/{id}/reschedule-logs`
  - `200 OK`: Mảng JSON các bản ghi `RescheduleLog` của đơn `{id}` (mảng rỗng `[]` nếu chưa đổi lần nào).
  - `404 Not Found`: `{"error": "Stay not found"}`

### 3.3. Trường hợp biên

- Với `TODAY = 2026-12-20`:
  - Đơn #1 (Milo, `2026-12-25`, 400,000): `daysBefore = 5` -> phí `0%` (`0`).
  - Đơn #2 (Bong, `2026-12-22`, 600,000): `daysBefore = 2` -> phí `15%` (`90,000`).
  - Đơn #3 (Lucky, `2026-12-20`, 500,000): `daysBefore = 0` -> phí `30%` (`150,000`).
- Đổi lịch 1 đơn 2 lần thành công (`rescheduleCount = 2`, `totalFee` cộng dồn 2 lần); đổi lần 3 bị chặn `409`.
- Đổi 1 đơn `SMALL` sang ngày `2026-12-26` (đã đầy 4 `SMALL`) -> chặn `409`.
- Đổi 1 đơn `LARGE` (vd: #3 Lucky) sang ngày `2026-12-26` (0/4 `LARGE`) -> thành công `200` với phí 30% (`150,000`).
- Đổi sang ngày trùng ngày hiện tại hoặc ngày `< 2026-12-20` -> chặn `400`.
- Đổi đơn `CANCELLED` (#4) hoặc `COMPLETED` (#5) -> chặn `409`.

### 3.4. Tiêu chí chấp nhận

- Tính đúng 3 mức phí 0%, 15%, 30% theo `TODAY` và cộng dồn `totalFee` chính xác.
- Chặn đúng lần đổi thứ 3 (`409`) và chặn đúng đầy 4 chỗ theo cùng `kennelType` (`409`).
- Mỗi lần đổi thành công tạo đúng 1 dòng trong bảng `reschedule_logs` và trả về đầy đủ qua cả response đổi lịch lẫn `GET /api/stays/{id}/reschedule-logs`.
- Giao diện React cho phép chọn ngày mới, đổi lịch và xem lịch sử đổi lịch thật từ API.

---

## 4. Vấn đề 3 — Hoàn tất đơn với `PAW10` và Báo cáo theo ngày

### 4.1. Quy tắc nghiệp vụ

1. **Hoàn tất đơn (Complete Stay):**
   - Đơn phải tồn tại (`404`) và đang ở trạng thái `BOOKED` (`409` nếu đã `CANCELLED` hoặc `COMPLETED`).
   - Mã giảm giá (`voucherCode`, tuỳ chọn):
     - Nếu `null` hoặc rỗng sau `trim`: không áp dụng mã (`voucherCode = null`, `discountAmount = 0`).
     - Nếu có nhập mã: chuẩn hoá `trim`; chỉ chấp nhận mã hợp lệ duy nhất `PAW10` (không phân biệt hoa/thường khi so khớp, lưu chuẩn hoá `"PAW10"`, hoặc từ chối mọi mã khác với `400 Bad Request`).
     - Điều kiện áp dụng `PAW10`: đơn phải có `nights >= 2`. Nếu `nights < 2` (đơn 1 đêm) -> từ chối với `400 Bad Request`.
     - Mức giảm: `10%` trên giá lưu trú gốc `totalPrice` (`discountAmount = Math.round(totalPrice * 0.10)`), không giảm trên `totalFee`.
   - Số tiền thanh toán cuối cùng: `finalPrice = totalPrice - discountAmount + totalFee`.
   - Cập nhật `status = COMPLETED`, `voucherCode`, `discountAmount`, `finalPrice` và lưu DB.
2. **Báo cáo theo ngày (Daily Report):**
   - Tham số `date` (định dạng `YYYY-MM-DD`; nếu bỏ trống mặc định dùng `TODAY`; nếu sai định dạng trả `400`).
   - Thống kê tất cả đơn có `checkInDate == date`:
     - **Công suất theo loại chuồng (chỉ tính đơn `BOOKED`):**
       - `smallBooked`, `smallCapacity = 4`, `smallAvailable = 4 - smallBooked`.
       - `largeBooked`, `largeCapacity = 4`, `largeAvailable = 4 - largeBooked`.
     - **Số lượng đơn theo trạng thái:** `bookedCount`, `completedCount`, `cancelledCount`, `totalStays`.
     - **Doanh thu trong ngày:**
       - `completedRevenue`: tổng `finalPrice` của các đơn `COMPLETED` trong ngày (fallback `totalPrice - discountAmount + totalFee` nếu `finalPrice` null).
       - `bookedRevenue` (dự kiến): tổng `totalPrice + totalFee` của các đơn `BOOKED` trong ngày.
       - `totalFee`: tổng `totalFee` của các đơn `BOOKED` và `COMPLETED` trong ngày.
       - `totalDiscount`: tổng `discountAmount` của các đơn `COMPLETED` trong ngày.

### 4.2. API Contract

- **Hoàn tất đơn:** `POST /api/stays/{id}/complete`
  - Request (body tuỳ chọn):
    ```json
    {
      "voucherCode": "PAW10"
    }
    ```
  - `200 OK`: Trả về đối tượng `Stay` đã cập nhật (`status: "COMPLETED"`, `voucherCode`, `discountAmount`, `finalPrice`).
  - `400 Bad Request`: `{"error": "Invalid voucher code"}` hoặc `{"error": "Voucher PAW10 requires at least 2 nights"}`.
  - `404 Not Found`: `{"error": "Stay not found"}`
  - `409 Conflict`: `{"error": "Only BOOKED stays can be completed"}`
- **Báo cáo theo ngày:** `GET /api/reports/daily?date=2026-12-26`
  - `200 OK`:
    ```json
    {
      "date": "2026-12-26",
      "kennels": {
        "SMALL": { "booked": 4, "capacity": 4, "available": 0 },
        "LARGE": { "booked": 0, "capacity": 4, "available": 4 }
      },
      "counts": {
        "totalStays": 4,
        "booked": 4,
        "completed": 0,
        "cancelled": 0
      },
      "revenue": {
        "completedRevenue": 0,
        "bookedRevenue": 800000,
        "totalFee": 0,
        "totalDiscount": 0
      }
    }
    ```
  - `400 Bad Request`: `{"error": "Invalid date format, expected YYYY-MM-DD"}`

### 4.3. Trường hợp biên

- Hoàn tất đơn #2 (Bong, 3 đêm, `totalPrice = 600000`) với `PAW10`: `discountAmount = 60000`, `finalPrice = 600000 - 60000 + totalFee`.
- Hoàn tất đơn 1 đêm (vd: #6 Su, `nights = 1`) với `PAW10` -> từ chối `400`.
- Hoàn tất đơn bất kỳ với mã sai (`"SALE50"`, `"PAW20"`) -> từ chối `400`.
- Hoàn tất đơn không nhập voucher (`null` hoặc `""`) -> thành công `200`, `discountAmount = 0`.
- Hoàn tất đơn đã `COMPLETED` (#5) hoặc `CANCELLED` (#4) -> từ chối `409`.
- Báo cáo ngày `2026-12-26` (dữ liệu mẫu): `SMALL` 4/4 (available 0), `LARGE` 0/4 (available 4), `bookedRevenue = 800000`.
- Báo cáo ngày `2026-12-29` (ngày chưa có đơn hoặc có đơn mới đổi sang): phản ánh đúng số liệu thực tế trong DB.
- Báo cáo ngày sai định dạng (`date=2026-13-45`) -> trả `400`.

### 4.4. Tiêu chí chấp nhận

- Áp dụng đúng `PAW10` cho đơn `>= 2` đêm, từ chối đúng mã sai và đơn 1 đêm (`400`), tính đúng `finalPrice`.
- Báo cáo ngày trả về chính xác công suất theo từng loại chuồng và doanh thu thực tế cho `2026-12-26`, `2026-12-29` và các ngày khác.
- Giao diện React hỗ trợ hoàn tất đơn (kèm ô nhập mã voucher tuỳ chọn) và hiển thị báo cáo ngày trực quan từ API thật.

---

## 5. Vấn đề 4 — Phản biện mã agent (`sample-agent.diff`)

### 5.1. Quy tắc nghiệp vụ & phạm vi

- **Không chỉnh sửa tệp `sample-agent.diff`.**
- Đọc kỹ toàn bộ diff trong `sample-agent.diff`, chỉ ra đầy đủ các lỗi logic/nghiệp vụ nghiêm trọng, nêu rõ:
  1. Vị trí / đoạn mã lỗi (file, method, dòng cụ thể trong diff).
  2. Hậu quả khi chạy thực tế.
  3. Cách sửa đúng theo đặc tả.
- Ghi kết quả phản biện rõ ràng vào Mục 5 của `submission.md`.

### 5.2. Các lỗi cốt lõi đã xác định trong `sample-agent.diff`

| STT | Vị trí trong `sample-agent.diff` | Lỗi nghiệp vụ | Hậu quả thực tế | Cách sửa đúng |
|---|---|---|---|---|
| 1 | `StayService.cancelStay` (dòng 9–11) | Xoá kiểm tra trạng thái `stay.getStatus() != StayStatus.BOOKED` | Cho phép huỷ lại đơn đã `CANCELLED` hoặc huỷ ngược đơn đã `COMPLETED`, làm sai lệch trạng thái và báo cáo doanh thu | Giữ nguyên điều kiện chặn: nếu `status != BOOKED` ném `409 Conflict` |
| 2 | `StayService.rescheduleStay` (dòng 27) | Đếm công suất bằng `countByCheckInDateAndStatus(newDate, StayStatus.BOOKED)` mà không lọc theo `kennelType` | Gộp chung chuồng `SMALL` và `LARGE` vào hạn mức 4 chỗ (vd: ngày `2026-12-26` đầy 4 `SMALL` sẽ chặn oan đơn `LARGE`) | Đếm theo cả `kennelType`: `countByCheckInDateAndKennelTypeAndStatus(newDate, stay.getKennelType(), StayStatus.BOOKED)` |
| 3 | `StayService.rescheduleStay` (dòng 32–35) | Tính `daysBefore = ChronoUnit.DAYS.between(stay.getCheckInDate(), newDate)` thay vì từ `TODAY` đến `stay.getCheckInDate()`, đồng thời thiếu kiểm tra `newDate >= TODAY` và `newDate != oldDate` | Tính sai hoàn toàn phí đổi lịch (đơn nhận hôm nay dời sang 5 ngày sau bị tính phí 0% thay vì 30%), đồng thời cho phép đổi về ngày quá khứ hoặc trùng ngày cũ | Kiểm tra `newDate >= today` và `!newDate.equals(oldDate)` (`400`), tính `daysBefore = ChronoUnit.DAYS.between(today, stay.getCheckInDate())` và chặn nếu `daysBefore < 0` |
| 4 | `StayService.rescheduleStay` (dòng 41) | Không lưu bản ghi vào bảng `reschedule_logs` và hardcode trả về `List.of()` | Mất hoàn toàn lịch sử đổi lịch, không truy vết được các lần đổi và phí tương ứng | Đặt `@Transactional`, lưu `RescheduleLog(stay, oldDate, newDate, fee)` vào DB và trả danh sách lịch sử thật từ `rescheduleLogRepository` |

### 5.3. Tiêu chí chấp nhận

- Bảng phản biện trong `submission.md` trình bày đủ, chính xác các lỗi trong `sample-agent.diff`, dẫn chiếu đúng vị trí, hậu quả thực tế và giải pháp khớp với mã triển khai thật của dự án.
- `git diff sample-agent.diff` rỗng (tệp không bị chỉnh sửa).

---

## 6. Phạm vi KHÔNG thực hiện (Out of Scope)

Để tập trung vào đúng yêu cầu đề bài và giữ kiến trúc gọn sạch, các hạng mục sau **không nằm trong phạm vi triển khai**:
- Đăng nhập, đăng xuất, quản lý tài khoản người dùng (Authentication).
- Phân quyền theo vai trò người dùng (Authorization / RBAC).
- Tích hợp cổng thanh toán trực tuyến (VNPay, Momo, Stripe, v.v.).
- Gửi thông báo Email / SMS / Push Notification.
- Tải lên hình ảnh thú cưng, hồ sơ bệnh án thú y, quản lý bác sĩ/nhân viên.
- Xuất báo cáo PDF/Excel, đa chi nhánh hoặc biểu đồ phức tạp ngoài báo cáo ngày theo đề bài.
