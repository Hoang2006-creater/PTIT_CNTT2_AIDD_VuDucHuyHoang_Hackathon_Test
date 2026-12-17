# PHIẾU NỘP BÀI – HACKATHON 01 (150 PHÚT)

- **Mã đề:** 01
- **Họ và tên:**
- **Lớp:**
- **Link repository GitHub:**
- **Hệ điều hành:** (Windows / macOS)
- **Phiên bản Java, Gradle, Node:**

---

## 1. Tóm tắt quy trình AI-Driven & Tài liệu trong repository
Liệt kê đường dẫn các tệp quy ước, phân tích/đặc tả và kế hoạch bạn đã tạo trong repository:

```text
(Ghi ngắn gọn tại đây)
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
| 1 | | | |
| 2 | | | |
| 3 | | | |

---

## 6. Rà soát thay đổi, Build React & Lịch sử Git
Dán kết quả `git log --oneline`, `git diff --stat` (hoặc `git log --stat -n 3`), `git status` và kết quả `npm run build` ở `frontend/`:

```text
(Dán kết quả tại đây)
```