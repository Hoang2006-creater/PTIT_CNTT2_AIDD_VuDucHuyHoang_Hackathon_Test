# PHIẾU NỘP BÀI – HACKATHON 01 (150 PHÚT)

- **Mã đề:** 01
- **Họ và tên:** Vũ Đức Huy Hoàng
- **Lớp:** PTIT CNTT2
- **Link repository GitHub:** https://github.com/Hoang2006-creater/PTIT_CNTT2_AIDD_VuDucHuyHoang_Hackathon_Test
- **Hệ điều hành:** Windows 11
- **Phiên bản Java, Gradle, Node:** OpenJDK 17.0.21.1 (Temurin), Gradle 9.2.0, Node.js v22.18.0 (npm 10.9.3), MySQL 8.0.40

---

## 1. Tóm tắt quy trình AI-Driven & Tài liệu trong repository
Liệt kê đường dẫn các tệp quy ước, phân tích/đặc tả và kế hoạch bạn đã tạo trong repository:

```text
1. Quy ước dự án: AGENTS.md (commit trước code, kiểm chứng công nghệ, đặt tên tiếng Anh, API lỗi {"error":"..."}, không đọc/commit .env, không sửa sample-agent.diff và 9 đơn mẫu).
2. Đặc tả kỹ thuật: docs/SPEC.md (đầy đủ 4 vấn đề: quy tắc nghiệp vụ, API contract, trường hợp biên, tiêu chí chấp nhận và phạm vi không thực hiện).
3. Kế hoạch triển khai: docs/PLAN.md (11 task theo thứ tự phụ thuộc từ DB/Entity -> API từng vấn đề -> ghép nối React -> phản biện sample-agent.diff -> kiểm thử & bàn giao).
4. Quy trình thực hiện: Khởi tạo Git -> tạo & duyệt AGENTS.md / SPEC.md / PLAN.md -> triển khai từng vấn đề (VĐ1 -> VĐ2 -> VĐ3 -> VĐ4) -> kiểm thử thật trên MySQL + Backend + Vite -> kiểm tra git diff --stat & commit sạch sau từng bước.
```

---

## 2. Bằng chứng chạy thật – Vấn đề 1 (Quản lý đơn cốt lõi: Danh sách, Lọc, Tạo đơn, Huỷ đơn)
Dán đầu vào và kết quả chạy thực tế (cả ca thành công lẫn ca lỗi biên như tìm `" milo "`, trạng thái sai, đầy 4 chuồng, huỷ đơn đã huỷ):

```text
[Health] GET /api/health -> 200 {"today":"2026-12-20","ok":true}
[List] GET /api/stays -> 200 (đủ 9 đơn mẫu #1..#9 tăng dần theo ID: Milo, Bong, Lucky, Kiki, Max, Su, Bi, Na, Xoai)
[Search trim] GET /api/stays?petName=%20milo%20 -> 200 [{"id":1,"petName":"Milo","ownerName":"Nguyen Minh Anh","kennelType":"SMALL","checkInDate":"2026-12-25","nights":2,"totalPrice":400000,"status":"BOOKED","rescheduleCount":0,"totalFee":0}]
[Search case-insensitive] GET /api/stays?petName=MILO -> 200 [{"id":1,"petName":"Milo",...}]
[Invalid status] GET /api/stays?status=INVALID -> 400 {"error":"Invalid status filter. Allowed values: BOOKED, CANCELLED, COMPLETED"}
[Create SMALL 3 nights] POST /api/stays {"petName":"TestSmall","ownerName":"Tester A","cageType":"SMALL","checkInDate":"2026-12-27","nights":3} -> 201 {"id":13,"petName":"TestSmall","kennelType":"SMALL","nights":3,"totalPrice":600000,"status":"BOOKED",...}
[Create LARGE 2 nights] POST /api/stays {"petName":"TestLarge","ownerName":"Tester B","cageType":"LARGE","checkInDate":"2026-12-27","nights":2} -> 201 {"id":14,"petName":"TestLarge","kennelType":"LARGE","nights":2,"totalPrice":500000,"status":"BOOKED",...}
[Empty petName] POST /api/stays {"petName":"   ",...} -> 400 {"error":"petName is required"}
[nights=0] POST /api/stays {..., "nights":0} -> 400 {"error":"nights must be an integer between 1 and 30"}
[nights=31] POST /api/stays {..., "nights":31} -> 400 {"error":"nights must be an integer between 1 and 30"}
[nights=2.5] POST /api/stays {..., "nights":2.5} -> 400 {"error":"Invalid request body or field format (nights must be an integer)"}
[Invalid calendar date] POST /api/stays {..., "checkInDate":"2026-02-31"} -> 400 {"error":"checkInDate must be a valid calendar date in YYYY-MM-DD format"}
[Past date] POST /api/stays {..., "checkInDate":"2026-12-19"} -> 400 {"error":"checkInDate cannot be before TODAY (2026-12-20)"}
[Full SMALL 2026-12-26] POST /api/stays {"petName":"FullSmall","cageType":"SMALL","checkInDate":"2026-12-26","nights":1} -> 409 {"error":"Kennel capacity is full for SMALL on 2026-12-26"}
[Available LARGE 2026-12-26] POST /api/stays {"petName":"AvailLarge","cageType":"LARGE","checkInDate":"2026-12-26","nights":1} -> 201 {"id":15,"kennelType":"LARGE","totalPrice":250000,"status":"BOOKED",...}
[Cancel BOOKED] POST /api/stays/13/cancel -> 200 {"id":13,"petName":"TestSmall","status":"CANCELLED",...}
[Cancel again] POST /api/stays/13/cancel -> 409 {"error":"Only BOOKED stays can be cancelled"}
[Cancel COMPLETED] POST /api/stays/5/cancel -> 409 {"error":"Only BOOKED stays can be cancelled"}
[Cancel non-existent] POST /api/stays/999/cancel -> 404 {"error":"Stay not found"}
[Persist CANCELLED in MySQL] GET /api/stays?status=CANCELLED&petName=TestSmall -> 200 (trả về bản ghi #13 status CANCELLED)
```

---

## 3. Bằng chứng chạy thật – Vấn đề 2 (Đổi ngày nhận chuồng & Lịch sử đổi lịch)
Dán đầu vào và kết quả chạy thực tế (phí 0%, phí 15%, phí 30%, chặn lần 3, chặn đầy 4 chỗ cùng loại, lịch sử đổi):

```text
[0% fee - Stay #1 (old 2026-12-25, daysNotice=5)] POST /api/stays/1/reschedule {"newDate":"2026-12-28"}
-> 200 {"stay":{"id":1,"petName":"Milo","checkInDate":"2026-12-28","nights":2,"totalPrice":400000,"rescheduleCount":1,"totalFee":0},"fee":0,"history":[{"id":1,"stayId":1,"oldCheckInDate":"2026-12-25","newCheckInDate":"2026-12-28","daysNotice":5,"fee":0,"rescheduledDate":"2026-12-20"}]}

[15% fee - Stay #2 (old 2026-12-22, daysNotice=2)] POST /api/stays/2/reschedule {"newDate":"2026-12-29"}
-> 200 {"stay":{"id":2,"petName":"Bong","checkInDate":"2026-12-29","nights":3,"totalPrice":600000,"rescheduleCount":1,"totalFee":90000},"fee":90000,"history":[{"id":2,"stayId":2,"oldCheckInDate":"2026-12-22","newCheckInDate":"2026-12-29","daysNotice":2,"fee":90000,"rescheduledDate":"2026-12-20"}]}

[30% fee + LARGE available on full-SMALL date - Stay #3 (old 2026-12-20, daysNotice=0)] POST /api/stays/3/reschedule {"newDate":"2026-12-26"}
-> 200 {"stay":{"id":3,"petName":"Lucky","kennelType":"LARGE","checkInDate":"2026-12-26","nights":2,"totalPrice":500000,"rescheduleCount":1,"totalFee":150000},"fee":150000,"history":[{"id":3,"stayId":3,"oldCheckInDate":"2026-12-20","newCheckInDate":"2026-12-26","daysNotice":0,"fee":150000,"rescheduledDate":"2026-12-20"}]}

[2nd reschedule - Stay #1] POST /api/stays/1/reschedule {"newDate":"2026-12-30"}
-> 200 {"stay":{"id":1,"checkInDate":"2026-12-30","rescheduleCount":2,"totalFee":0},"fee":0,"history":[...,{"id":4,"stayId":1,"oldCheckInDate":"2026-12-28","newCheckInDate":"2026-12-30","daysNotice":8,"fee":0,"rescheduledDate":"2026-12-20"}]}

[3rd reschedule blocked - Stay #1] POST /api/stays/1/reschedule {"newDate":"2026-12-31"}
-> 409 {"error":"Maximum reschedule limit (2) reached"}

[Full SMALL capacity 2026-12-26 - Stay #2] POST /api/stays/2/reschedule {"newDate":"2026-12-26"}
-> 409 {"error":"Kennel capacity is full for SMALL on 2026-12-26"}

[Same date - Stay #2] POST /api/stays/2/reschedule {"newDate":"2026-12-29"} -> 400 {"error":"newDate must be different from current checkInDate"}
[Before TODAY - Stay #2] POST /api/stays/2/reschedule {"newDate":"2026-12-19"} -> 400 {"error":"newDate cannot be before TODAY (2026-12-20)"}
[Invalid calendar date] POST /api/stays/2/reschedule {"newDate":"2026-02-31"} -> 400 {"error":"newDate must be a valid calendar date in YYYY-MM-DD format"}
[CANCELLED stay #4] POST /api/stays/4/reschedule {"newDate":"2026-12-29"} -> 409 {"error":"Only BOOKED stays can be rescheduled"}
[COMPLETED stay #5] POST /api/stays/5/reschedule {"newDate":"2026-12-29"} -> 409 {"error":"Only BOOKED stays can be rescheduled"}
[Non-existent #999] POST /api/stays/999/reschedule {"newDate":"2026-12-29"} -> 404 {"error":"Stay not found"}

[Cumulative fee - Temp Stay #16 (SMALL, 2 nights, 400000)]
- 1st (2026-12-21 -> 2026-12-22, daysNotice=1): 200 fee=60000, totalFee=60000
- 2nd (2026-12-22 -> 2026-12-28, daysNotice=2): 200 fee=60000, totalFee=120000
- GET /api/stays/16/history -> 200 (2 bản ghi: id=5 fee=60000, id=6 fee=60000)

[Past check-in date (daysNotice=-4 with TODAY=2026-12-25) - Temp Stay #17 (checkInDate=2026-12-21)]
POST /api/stays/17/reschedule {"newDate":"2026-12-28"} -> 409 {"error":"Cannot reschedule a stay whose check-in date has already passed"}

[History persists after Backend restart]
- GET /api/stays/1/history -> 200 (2 bản ghi #1, #4 còn nguyên trong MySQL)
- GET /api/stays/2/history -> 200 (1 bản ghi #2 fee=90000 còn nguyên trong MySQL)
- GET /api/stays/3/history -> 200 (1 bản ghi #3 fee=150000 còn nguyên trong MySQL)
```

---

## 4. Bằng chứng chạy thật – Vấn đề 3 (Hoàn tất đơn với PAW10 & Báo cáo theo ngày)
Dán đầu vào và kết quả chạy thực tế (hoàn tất đơn #2 có PAW10, từ chối mã sai/đơn 1 đêm, báo cáo ngày 2026-12-29 & 2026-12-26):

```text
[Complete Stay #2 (Bong, 3 nights, 600000, totalFee=90000) with PAW10]
POST /api/stays/2/complete {"loyaltyCode":"PAW10"}
-> 200 {"id":2,"petName":"Bong","checkInDate":"2026-12-29","nights":3,"totalPrice":600000,"status":"COMPLETED","rescheduleCount":1,"totalFee":90000,"discount":60000,"finalAmount":630000}

[Post-COMPLETED guards on Stay #2]
- POST /api/stays/2/complete {"loyaltyCode":"PAW10"} -> 409 {"error":"Only BOOKED stays can be completed"}
- POST /api/stays/2/cancel -> 409 {"error":"Only BOOKED stays can be cancelled"}
- POST /api/stays/2/reschedule {"newDate":"2026-12-31"} -> 409 {"error":"Only BOOKED stays can be rescheduled"}

[Status & ID guards]
- POST /api/stays/4/complete {} (CANCELLED) -> 409 {"error":"Only BOOKED stays can be completed"}
- POST /api/stays/999/complete {} -> 404 {"error":"Stay not found"}

[Loyalty code validation]
- PAW10 on 1-night stay #6 (Su): POST /api/stays/6/complete {"loyaltyCode":"PAW10"} -> 400 {"error":"Loyalty code PAW10 requires at least 2 nights"}
- Invalid code SALE50 on Stay #1: POST /api/stays/1/complete {"loyaltyCode":"SALE50"} -> 400 {"error":"Invalid loyalty code: SALE50"}

[Checkout variations on 2026-12-30]
- No loyalty code (#18, SMALL, 2 nights, 400000): POST /api/stays/18/complete {} -> 200 discount=0, finalAmount=400000
- 2-night PAW10 (#19, SMALL, 2 nights, 400000): POST /api/stays/19/complete {"loyaltyCode":"PAW10"} -> 200 discount=40000, finalAmount=360000
- 100000 VND cap (#20, LARGE, 6 nights, 1500000): POST /api/stays/20/complete {"loyaltyCode":"PAW10"} -> 200 discount=100000, finalAmount=1400000

[Daily Reports]
- GET /api/reports/daily?date=2026-12-26 -> 200 {"date":"2026-12-26","small":{"capacity":4,"used":4,"available":0},"large":{"capacity":4,"used":1,"available":3},"completedCount":0,"totalBaseRevenue":0,"totalRescheduleFee":0,"totalDiscount":0,"totalRevenue":0}
- GET /api/reports/daily?date=2026-12-29 -> 200 {"date":"2026-12-29","small":{"capacity":4,"used":0,"available":4},"large":{"capacity":4,"used":0,"available":4},"completedCount":1,"totalBaseRevenue":600000,"totalRescheduleFee":90000,"totalDiscount":60000,"totalRevenue":630000}
- GET /api/reports/daily?date=2026-12-30 -> 200 {"date":"2026-12-30","small":{"capacity":4,"used":1,"available":3},"large":{"capacity":4,"used":0,"available":4},"completedCount":3,"totalBaseRevenue":2300000,"totalRescheduleFee":0,"totalDiscount":140000,"totalRevenue":2160000}
- GET /api/reports/daily?date=2027-01-05 (no data) -> 200 {"date":"2027-01-05","small":{"capacity":4,"used":0,"available":4},"large":{"capacity":4,"used":0,"available":4},"completedCount":0,"totalBaseRevenue":0,"totalRescheduleFee":0,"totalDiscount":0,"totalRevenue":0}

[Daily Report invalid dates]
- GET /api/reports/daily (missing) -> 400 {"error":"date is required"}
- GET /api/reports/daily?date=26-12-2026 -> 400 {"error":"date must be a valid calendar date in YYYY-MM-DD format"}
- GET /api/reports/daily?date=2026-02-31 -> 400 {"error":"date must be a valid calendar date in YYYY-MM-DD format"}
```

---

## 5. Phản biện mã agent – Vấn đề 4 (`sample-agent.diff`)

| STT | Vị trí / Đoạn mã lỗi | Hậu quả khi chạy thực tế | Cách sửa đúng |
|---|---|---|---|
| 1 | `backend/src/main/java/com/pawcare/service/StayService.java` — phương thức `cancelStay(Long stayId)` (dòng 9–11 trong `sample-agent.diff`): xoá kiểm tra `if (stay.getStatus() != StayStatus.BOOKED)` | Đơn đã `COMPLETED` vẫn bị huỷ ngược sang `CANCELLED` (mất doanh thu thực thu trong báo cáo ngày); đơn đã `CANCELLED` vẫn trả `200 OK` thay vì `409 Conflict`. Ví dụ: huỷ đơn #5 (`Max`, `COMPLETED`, `500,000 VND`) sẽ ghi đè thành `CANCELLED` và làm hụt 500,000 VND doanh thu ngày `2026-12-15`. | Giữ nguyên điều kiện chặn trước khi chuyển trạng thái: nếu `stay.getStatus() != StayStatus.BOOKED` thì ném `ApiException(HttpStatus.CONFLICT, "Only BOOKED stays can be cancelled")`. |
| 2 | `backend/src/main/java/com/pawcare/service/StayService.java` — phương thức `rescheduleStay(Long stayId, String rawNewDate)` (dòng 27–30 trong `sample-agent.diff`): `stayRepository.countByCheckInDateAndStatus(newDate, StayStatus.BOOKED)` không lọc theo `kennelType` | Gộp chung sức chứa chuồng `SMALL` và `LARGE` vào cùng hạn mức 4 chỗ/ngày, dẫn tới từ chối oan (`409 Conflict`) loại chuồng vẫn còn chỗ trống. Ví dụ: ngày `2026-12-26` đã có 4 đơn `SMALL` (#6–#9) và `0/4` đơn `LARGE`; khi đổi lịch đơn #3 (`Lucky`, `LARGE`) sang `2026-12-26` sẽ bị chặn oan `409` dù chuồng `LARGE` còn trống cả 4 chỗ. | Đếm công suất theo đúng cặp `(newDate, stay.getKennelType())`: dùng `stayRepository.countByCheckInDateAndKennelTypeAndStatus(newDate, stay.getKennelType(), StayStatus.BOOKED)`. |
| 3 | `backend/src/main/java/com/pawcare/service/StayService.java` — phương thức `rescheduleStay(Long stayId, String rawNewDate)` (dòng 32–35 trong `sample-agent.diff`): `long daysBefore = ChronoUnit.DAYS.between(stay.getCheckInDate(), newDate);` (đồng thời thiếu kiểm tra `newDate < today`, `newDate == oldDate`, `daysNotice < 0`) | Tính sai hoàn toàn phí đổi lịch vì dựa trên khoảng cách giữa ngày cũ và ngày mới thay vì từ `TODAY` đến ngày nhận chuồng cũ. Ví dụ (`TODAY = 2026-12-20`): đơn #3 (`Lucky`, ngày cũ `2026-12-20`, `500,000 VND`) dời sang `2026-12-26` có `daysNotice = 0` phải chịu phí 30% (`150,000 VND`), nhưng code lỗi tính `between(2026-12-20, 2026-12-26) = 6` -> thu `0 VND`; ngược lại đơn #1 (`Milo`, ngày cũ `2026-12-25`, `400,000 VND`) dời sang `2026-12-26` phải miễn phí (`daysNotice = 5`), nhưng code lỗi tính `= 1` -> thu oan 15% (`60,000 VND`). | Kiểm tra `newDate >= today` và `!newDate.equals(oldDate)` (`400`), tính `long daysNotice = ChronoUnit.DAYS.between(today, stay.getCheckInDate())`, chặn `daysNotice < 0` (`409`), rồi áp phí 0% (`>= 3`), 15% (`1..2`), 30% (`0`). |

### Phân tích chi tiết 3 lỗi nghiêm trọng trong `sample-agent.diff`

#### Lỗi 1: Xoá điều kiện kiểm tra trạng thái `BOOKED` khi huỷ đơn
1. **Vị trí lỗi:** `backend/src/main/java/com/pawcare/service/StayService.java`, phương thức `cancelStay(Long stayId)`, dòng 9–11 của `sample-agent.diff`:
   ```java
   -    if (stay.getStatus() != StayStatus.BOOKED) {
   -      throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED stays can be cancelled");
   -    }
   ```
2. **Quy tắc nghiệp vụ bị vi phạm:** Chỉ được phép huỷ đơn đang ở trạng thái `BOOKED`; mọi đơn đang ở trạng thái `CANCELLED` hoặc `COMPLETED` khi gọi `POST /api/stays/{id}/cancel` phải bị từ chối với HTTP `409 Conflict`.
3. **Hậu quả thực tế:** Cho phép huỷ ngược đơn đã hoàn tất (`COMPLETED`) sang `CANCELLED`, làm sai lệch trạng thái lịch sử và làm hụt doanh thu thực thu trên báo cáo ngày; đồng thời gọi huỷ lại đơn đã `CANCELLED` vẫn trả `200 OK` thay vì `409 Conflict`.
4. **Ví dụ cụ thể trên dữ liệu mẫu:**
   - Gọi `POST /api/stays/5/cancel` đối với đơn **#5 (`Max`, `LARGE`, `2026-12-15`, `500,000 VND`, `COMPLETED`)**: hệ thống ghi đè trạng thái thành `CANCELLED` và trả `200 OK`, làm báo cáo ngày `2026-12-15` mất 500,000 VND doanh thu.
   - Gọi `POST /api/stays/4/cancel` đối với đơn **#4 (`Kiki`, `CANCELLED`)**: trả `200 OK` thay vì `409 Conflict`.
5. **Cách sửa đúng:** Giữ nguyên kiểm tra trạng thái trước khi lưu:
   ```java
   public Stay cancelStay(Long stayId) {
     Stay stay = stayRepository.findById(stayId)
         .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Stay not found"));
     if (stay.getStatus() != StayStatus.BOOKED) {
       throw new ApiException(HttpStatus.CONFLICT, "Only BOOKED stays can be cancelled");
     }
     stay.setStatus(StayStatus.CANCELLED);
     return stayRepository.save(stay);
   }
   ```

#### Lỗi 2: Kiểm tra sức chứa ngày mới không phân tách theo loại chuồng (`kennelType`)
1. **Vị trí lỗi:** `backend/src/main/java/com/pawcare/service/StayService.java`, phương thức `rescheduleStay(Long stayId, String rawNewDate)`, dòng 27–30 của `sample-agent.diff`:
   ```java
   long usedCapacity = stayRepository.countByCheckInDateAndStatus(newDate, StayStatus.BOOKED);
   if (usedCapacity >= MAX_CAPACITY_PER_TYPE) {
     throw new ApiException(HttpStatus.CONFLICT, "New date is at full capacity");
   }
   ```
2. **Quy tắc nghiệp vụ bị vi phạm:** Công suất tối đa `4` đơn `BOOKED` được tính **riêng cho từng loại chuồng** (`SMALL` tối đa 4 chỗ/ngày, `LARGE` tối đa 4 chỗ/ngày) trong cùng ngày nhận chuồng.
3. **Hậu quả thực tế:** Hệ thống đếm gộp tất cả đơn `BOOKED` của cả `SMALL` và `LARGE` vào cùng giới hạn 4 chỗ. Khi một loại chuồng đã đủ 4 đơn (hoặc tổng hai loại đạt 4 đơn), mọi yêu cầu đổi lịch sang loại chuồng còn trống trong ngày đó đều bị từ chối oan với `409 Conflict`.
4. **Ví dụ cụ thể trên dữ liệu mẫu:** Ngày **`2026-12-26`** đang có 4 đơn `SMALL` ở trạng thái `BOOKED` (#6 `Su`, #7 `Bi`, #8 `Na`, #9 `Xoai`) và **0/4** đơn `LARGE`. Khi đổi lịch đơn **#3 (`Lucky`, `LARGE`, `2026-12-20`)** sang `2026-12-26`, câu truy vấn lỗi trả về `usedCapacity = 4 >= 4` và ném `409 Conflict`, chặn oan đơn `LARGE` dù chuồng `LARGE` còn trống 4/4 chỗ.
5. **Cách sửa đúng:** Lọc thêm điều kiện `stay.getKennelType()` khi kiểm tra sức chứa:
   ```java
   long usedCapacity = stayRepository.countByCheckInDateAndKennelTypeAndStatus(
       newDate, stay.getKennelType(), StayStatus.BOOKED);
   if (usedCapacity >= MAX_CAPACITY_PER_TYPE) {
     throw new ApiException(HttpStatus.CONFLICT, "New date is at full capacity");
   }
   ```

#### Lỗi 3: Tính sai công thức số ngày báo trước khi áp phí đổi lịch
1. **Vị trí lỗi:** `backend/src/main/java/com/pawcare/service/StayService.java`, phương thức `rescheduleStay(Long stayId, String rawNewDate)`, dòng 32–35 của `sample-agent.diff`:
   ```java
   long daysBefore = ChronoUnit.DAYS.between(stay.getCheckInDate(), newDate);
   int fee = 0;
   if (daysBefore == 0) fee = (int) Math.round(stay.getTotalPrice() * 0.30);
   else if (daysBefore >= 1 && daysBefore <= 2) fee = (int) Math.round(stay.getTotalPrice() * 0.15);
   ```
2. **Quy tắc nghiệp vụ bị vi phạm:** Số ngày báo trước phải tính từ ngày hệ thống `TODAY` (`PAWCARE_TODAY`) đến **ngày nhận chuồng cũ** (`daysNotice = ChronoUnit.DAYS.between(today, oldCheckInDate)`), không tính khoảng cách giữa ngày cũ và ngày mới; đồng thời phải chặn `newDate < today` (`400`), `newDate == oldDate` (`400`) và `daysNotice < 0` (`409`).
3. **Hậu quả thực tế:** Sai hoàn toàn biểu phí đổi lịch (0% / 15% / 30%): khách đổi sát ngày chỉ cần chọn ngày mới cách xa `>= 3` ngày là né được phí 15%–30% (gây thất thoát doanh thu); ngược lại khách báo trước sớm `>= 3` ngày nhưng chỉ dời 1–2 ngày lại bị thu oan phí 15%; nếu đổi về ngày sớm hơn ngày cũ (`daysBefore < 0`) thì phí rơi về `0 VND`.
4. **Ví dụ cụ thể trên dữ liệu mẫu (`TODAY = 2026-12-20`):**
   - Đơn **#3 (`Lucky`, ngày cũ `2026-12-20`, `500,000 VND`)** đổi sang `2026-12-26`: đúng nghiệp vụ `daysNotice = between(2026-12-20, 2026-12-20) = 0` -> phí 30% = **`150,000 VND`**; nhưng code lỗi tính `between(2026-12-20, 2026-12-26) = 6` -> thu **`0 VND`** (thất thoát `150,000 VND`).
   - Đơn **#1 (`Milo`, ngày cũ `2026-12-25`, `400,000 VND`)** đổi sang `2026-12-26`: đúng nghiệp vụ `daysNotice = between(2026-12-20, 2026-12-25) = 5` -> phí **`0 VND`**; nhưng code lỗi tính `between(2026-12-25, 2026-12-26) = 1` -> thu oan 15% = **`60,000 VND`**.
5. **Cách sửa đúng:** Kiểm tra hợp lệ `newDate`, tính `daysNotice` từ `today` đến `stay.getCheckInDate()`, chặn `daysNotice < 0`, rồi tính phí:
   ```java
   LocalDate today = getToday();
   if (newDate.isBefore(today)) {
     throw new ApiException(HttpStatus.BAD_REQUEST, "newDate cannot be before TODAY");
   }
   if (newDate.equals(stay.getCheckInDate())) {
     throw new ApiException(HttpStatus.BAD_REQUEST, "newDate must be different from current checkInDate");
   }
   long daysNotice = ChronoUnit.DAYS.between(today, stay.getCheckInDate());
   if (daysNotice < 0) {
     throw new ApiException(HttpStatus.CONFLICT, "Cannot reschedule a stay past its check-in date");
   }
   int fee = 0;
   if (daysNotice == 0) {
     fee = (int) Math.round(stay.getTotalPrice() * 0.30);
   } else if (daysNotice <= 2) {
     fee = (int) Math.round(stay.getTotalPrice() * 0.15);
   }
   ```

*(Ghi chú thêm: ngoài 3 lỗi nghiêm trọng cốt lõi trên, dòng 41 của `sample-agent.diff` cũng chưa lưu lịch sử đổi lịch xuống DB và hardcode trả `List.of()`.)*

---

## 6. Rà soát thay đổi, Build React & Lịch sử Git
Dán kết quả `git log --oneline`, `git diff --stat` (hoặc `git log --stat -n 3`), `git status` và kết quả `npm run build` ở `frontend/`:

```text
=== Backend Build (Gradle 9.2.0) ===
gradle.bat build -x test --offline -> BUILD SUCCESSFUL (pawcare-backend-1.0.0.jar)

=== Frontend Build (npm.cmd run build) ===
vite v5.4.21 building for production...
✓ 31 modules transformed.
dist/index.html                   0.42 kB │ gzip:  0.29 kB
dist/assets/index-CIXvXEWY.css    2.11 kB │ gzip:  0.84 kB
dist/assets/index-Vs5CmXBr.js   155.95 kB │ gzip: 49.43 kB
✓ built in 523ms

=== Vite Dev Server & Proxy Check (5173 -> 8080) ===
GET http://localhost:5173/ -> 200 OK
GET http://localhost:5173/api/health -> 200 {"today":"2026-12-20","ok":true}
GET http://localhost:5173/api/reports/daily?date=2026-12-29 -> 200 {"date":"2026-12-29","small":{"capacity":4,"used":0,"available":4},"large":{"capacity":4,"used":0,"available":4},"completedCount":1,"totalBaseRevenue":600000,"totalRescheduleFee":90000,"totalDiscount":60000,"totalRevenue":630000}
Lưu ý QA trình duyệt: CHƯA KIỂM thao tác click trực tiếp trên Chrome (do Chrome chưa bật DevToolsActivePort); cần kiểm tra thủ công trên http://localhost:5173.

=== Git Log (git log --oneline) ===
5fa52ad docs: review three critical defects in sample agent diff
f17f648 feat: implement checkout loyalty discounts and daily reports
a75fb56 feat: implement rescheduling fees and persistent history
4360556 feat: implement core stay management
1a4b896 docs: define project rules specification and implementation plan
2e9c4a7 chore: initialize pawcare starter kit

=== Git Security & Diff Audit ===
- git diff 2e9c4a7 HEAD -- sample-agent.diff: (rỗng - không bị chỉnh sửa)
- Kiểm tra tệp cấm trong lịch sử Git (.env, backend/build/, backend/.gradle/, frontend/node_modules/): 0 kết quả (sạch)
- Remote origin: https://github.com/Hoang2006-creater/PTIT_CNTT2_AIDD_VuDucHuyHoang_Hackathon_Test.git
- git status --short: (working tree clean trước commit cuối)
```