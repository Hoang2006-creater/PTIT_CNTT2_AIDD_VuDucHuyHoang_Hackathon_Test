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
(Dán kết quả tại đây)
```

---

## 4. Bằng chứng chạy thật – Vấn đề 3 (Hoàn tất đơn với PAW10 & Báo cáo theo ngày)
Dán đầu vào và kết quả chạy thực tế (hoàn tất đơn #2 có PAW10, từ chối mã sai/đơn 1 đêm, báo cáo ngày 2026-12-29 & 2026-12-26):

```text
(Dán kết quả tại đây)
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