import { useEffect, useState } from "react";

const INITIAL_FORM = {
  petName: "",
  ownerName: "",
  kennelType: "SMALL",
  checkInDate: "2026-12-24",
  nights: 2,
};

const PRICE_PER_NIGHT = {
  SMALL: 200000,
  LARGE: 250000,
};

function formatCurrency(amount) {
  return `${Number(amount || 0).toLocaleString("vi-VN")} VND`;
}

export default function App() {
  const [today, setToday] = useState("...");
  const [stays, setStays] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [statusFilter, setStatusFilter] = useState("");
  const [petNameFilter, setPetNameFilter] = useState("");
  const [reportDate, setReportDate] = useState("2026-12-26");
  const [dailyReport, setDailyReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const [banner, setBanner] = useState(null);
  const [loadingStays, setLoadingStays] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState("");
  const [rescheduling, setRescheduling] = useState(false);

  const [completeTarget, setCompleteTarget] = useState(null);
  const [loyaltyCode, setLoyaltyCode] = useState("");
  const [completing, setCompleting] = useState(false);

  const [historyStay, setHistoryStay] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const parsedNights = Number(form.nights);
  const estimatedPrice =
    Number.isInteger(parsedNights) && parsedNights > 0
      ? (PRICE_PER_NIGHT[form.kennelType] || 0) * parsedNights
      : 0;

  async function fetchStays(nextStatus = statusFilter, nextPetName = petNameFilter) {
    setLoadingStays(true);
    try {
      const params = new URLSearchParams();
      if (nextStatus) params.set("status", nextStatus);
      if (nextPetName && nextPetName.trim()) params.set("petName", nextPetName);
      const query = params.toString();
      const res = await fetch(`/api/stays${query ? `?${query}` : ""}`);
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Không thể tải danh sách đơn lưu trú." });
        return;
      }
      setStays(data);
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi tải danh sách đơn lưu trú." });
    } finally {
      setLoadingStays(false);
    }
  }

  async function fetchDailyReport(targetDate = reportDate) {
    setLoadingReport(true);
    try {
      const params = new URLSearchParams();
      if (targetDate) params.set("date", targetDate);
      const res = await fetch(`/api/reports/daily?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Không thể tải báo cáo ngày." });
        setDailyReport(null);
        return;
      }
      setDailyReport(data);
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi tải báo cáo ngày." });
    } finally {
      setLoadingReport(false);
    }
  }

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setToday(data.today || "2026-12-20"))
      .catch(() => setBanner({ type: "err", text: "Chưa kết nối được Backend tại cổng 8080." }));
    fetchStays("", "");
    fetchDailyReport("2026-12-26");
  }, []);

  async function handleCreateStay(e) {
    e.preventDefault();
    setSubmitting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/stays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          petName: form.petName,
          ownerName: form.ownerName,
          kennelType: form.kennelType,
          checkInDate: form.checkInDate,
          nights: Number(form.nights),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Tạo đơn lưu trú thất bại." });
        return;
      }
      setBanner({
        type: "ok",
        text: `Đã tạo đơn #${data.id} cho "${data.petName}" (${data.kennelType}, ${data.nights} đêm) — Tổng tiền: ${formatCurrency(data.totalPrice)}.`,
      });
      setForm(INITIAL_FORM);
      await fetchStays();
      await fetchDailyReport(reportDate);
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi tạo đơn lưu trú." });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmCancel(stayId) {
    setCancellingId(stayId);
    setBanner(null);
    try {
      const res = await fetch(`/api/stays/${stayId}/cancel`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Huỷ đơn thất bại." });
        return;
      }
      setBanner({
        type: "ok",
        text: `Đã huỷ đơn #${data.id} ("${data.petName}") thành công.`,
      });
      setConfirmCancelId(null);
      if (rescheduleTarget && rescheduleTarget.id === stayId) setRescheduleTarget(null);
      if (completeTarget && completeTarget.id === stayId) setCompleteTarget(null);
      await fetchStays();
      await fetchDailyReport(reportDate);
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi huỷ đơn lưu trú." });
    } finally {
      setCancellingId(null);
    }
  }

  function openRescheduleForm(stay) {
    setConfirmCancelId(null);
    setCompleteTarget(null);
    setRescheduleTarget(stay);
    setNewDate(stay.checkInDate);
    setBanner(null);
  }

  async function handleRescheduleSubmit(e) {
    e.preventDefault();
    if (!rescheduleTarget) return;
    setRescheduling(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/stays/${rescheduleTarget.id}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Đổi lịch thất bại." });
        return;
      }
      setBanner({
        type: "ok",
        text: `Đổi lịch đơn #${data.stay.id} ("${data.stay.petName}") sang ${data.stay.checkInDate} thành công — Phí lần đổi: ${formatCurrency(data.fee)} | Tổng phí: ${formatCurrency(data.stay.totalFee)} | Số lần đổi: ${data.stay.rescheduleCount}/2.`,
      });
      setRescheduleTarget(null);
      setHistoryStay(data.stay);
      setHistoryItems(data.history || []);
      await fetchStays();
      await fetchDailyReport(reportDate);
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi đổi lịch." });
    } finally {
      setRescheduling(false);
    }
  }

  function openCompleteForm(stay) {
    setConfirmCancelId(null);
    setRescheduleTarget(null);
    setCompleteTarget(stay);
    setLoyaltyCode("");
    setBanner(null);
  }

  async function handleCompleteSubmit(e) {
    e.preventDefault();
    if (!completeTarget) return;
    setCompleting(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/stays/${completeTarget.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loyaltyCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Hoàn tất đơn thất bại." });
        return;
      }
      setBanner({
        type: "ok",
        text: `Hoàn tất đơn #${data.id} ("${data.petName}") — Tiền gốc: ${formatCurrency(data.totalPrice)} | Phí đổi: ${formatCurrency(data.totalFee)} | Giảm giá: ${formatCurrency(data.discount)} | Tổng thanh toán: ${formatCurrency(data.finalAmount)}.`,
      });
      setCompleteTarget(null);
      setLoyaltyCode("");
      await fetchStays();
      await fetchDailyReport(reportDate);
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi hoàn tất đơn." });
    } finally {
      setCompleting(false);
    }
  }

  async function handleViewHistory(stay) {
    setHistoryStay(stay);
    setLoadingHistory(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/stays/${stay.id}/history`);
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Không thể tải lịch sử đổi lịch." });
        setHistoryItems([]);
        return;
      }
      setHistoryItems(data);
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi tải lịch sử đổi lịch." });
      setHistoryItems([]);
    } finally {
      setLoadingHistory(false);
    }
  }

  function handleFilterSubmit(e) {
    e.preventDefault();
    setBanner(null);
    fetchStays(statusFilter, petNameFilter);
  }

  function handleResetFilter() {
    setStatusFilter("");
    setPetNameFilter("");
    setBanner(null);
    fetchStays("", "");
  }

  function handleReportSubmit(e) {
    e.preventDefault();
    setBanner(null);
    fetchDailyReport(reportDate);
  }

  return (
    <div>
      <h1>PawCare - Quản lý lịch lưu trú thú cưng</h1>
      <div className="meta">Ngày hệ thống (TODAY): {today}</div>

      {banner && <div className={`banner ${banner.type}`}>{banner.text}</div>}

      <div className="card">
        <h3>Tạo đơn lưu trú mới</h3>
        <form className="form-grid" onSubmit={handleCreateStay}>
          <input
            placeholder="Tên thú cưng"
            value={form.petName}
            onChange={(e) => setForm({ ...form, petName: e.target.value })}
            required
          />
          <input
            placeholder="Tên chủ nuôi"
            value={form.ownerName}
            onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
            required
          />
          <select
            value={form.kennelType}
            onChange={(e) => setForm({ ...form, kennelType: e.target.value })}
          >
            <option value="SMALL">Chuồng SMALL (200.000/đêm)</option>
            <option value="LARGE">Chuồng LARGE (250.000/đêm)</option>
          </select>
          <input
            type="date"
            value={form.checkInDate}
            onChange={(e) => setForm({ ...form, checkInDate: e.target.value })}
            required
          />
          <input
            type="number"
            min="1"
            max="30"
            step="1"
            value={form.nights}
            onChange={(e) => setForm({ ...form, nights: e.target.value })}
            required
          />
          <button type="submit" disabled={submitting}>
            {submitting ? "Đang đặt lịch..." : "Đặt lịch"}
          </button>
        </form>
        <div className="estimate-row">
          Giá dự kiến: <strong>{formatCurrency(estimatedPrice)}</strong>
        </div>
      </div>

      {rescheduleTarget && (
        <div className="card highlight-card">
          <h3>
            Đổi ngày nhận chuồng cho đơn #{rescheduleTarget.id} — {rescheduleTarget.petName} (
            {rescheduleTarget.kennelType})
          </h3>
          <div className="meta">
            Ngày hiện tại: <strong>{rescheduleTarget.checkInDate}</strong> | Số lần đã đổi:{" "}
            <strong>{rescheduleTarget.rescheduleCount || 0}/2</strong> | Tổng phí hiện tại:{" "}
            <strong>{formatCurrency(rescheduleTarget.totalFee || 0)}</strong>
          </div>
          <form className="filter-row" onSubmit={handleRescheduleSubmit}>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              required
            />
            <button type="submit" disabled={rescheduling}>
              {rescheduling ? "Đang đổi lịch..." : "Xác nhận đổi lịch"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setRescheduleTarget(null)}
              disabled={rescheduling}
            >
              Đóng
            </button>
          </form>
        </div>
      )}

      {completeTarget && (
        <div className="card complete-card">
          <h3>
            Hoàn tất đơn #{completeTarget.id} — {completeTarget.petName} ({completeTarget.nights}{" "}
            đêm)
          </h3>
          <div className="meta">
            Tiền gốc: <strong>{formatCurrency(completeTarget.totalPrice)}</strong> | Tổng phí đổi
            lịch: <strong>{formatCurrency(completeTarget.totalFee || 0)}</strong> | Mã ưu đãi hỗ
            trợ: <strong>PAW10</strong> (giảm 10% tiền gốc, tối đa 100.000 VND, đơn từ 2 đêm)
          </div>
          <form className="filter-row" onSubmit={handleCompleteSubmit}>
            <input
              placeholder="Mã ưu đãi (tuỳ chọn, vd: PAW10)"
              value={loyaltyCode}
              onChange={(e) => setLoyaltyCode(e.target.value)}
            />
            <button type="submit" className="success" disabled={completing}>
              {completing ? "Đang hoàn tất..." : "Xác nhận hoàn tất"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setCompleteTarget(null)}
              disabled={completing}
            >
              Đóng
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <h3>Danh sách đơn lưu trú</h3>
        <form className="filter-row" onSubmit={handleFilterSubmit}>
          <input
            placeholder="Tìm theo tên thú cưng..."
            value={petNameFilter}
            onChange={(e) => setPetNameFilter(e.target.value)}
          />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="BOOKED">BOOKED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
          <button type="submit" disabled={loadingStays}>
            {loadingStays ? "Đang tải..." : "Lọc"}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={handleResetFilter}
            disabled={loadingStays}
          >
            Đặt lại
          </button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Thú cưng</th>
                <th>Chủ nuôi</th>
                <th>Chuồng</th>
                <th>Ngày nhận</th>
                <th>Số đêm</th>
                <th>Tiền gốc</th>
                <th>Phí đổi</th>
                <th>Giảm giá</th>
                <th>Thanh toán</th>
                <th>Lần đổi</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loadingStays ? (
                <tr>
                  <td colSpan="13">Đang tải danh sách đơn lưu trú...</td>
                </tr>
              ) : stays.length === 0 ? (
                <tr>
                  <td colSpan="13">Không có đơn lưu trú nào phù hợp.</td>
                </tr>
              ) : (
                stays.map((stay) => (
                  <tr key={stay.id}>
                    <td>{stay.id}</td>
                    <td>{stay.petName}</td>
                    <td>{stay.ownerName}</td>
                    <td>{stay.kennelType}</td>
                    <td>{stay.checkInDate}</td>
                    <td>{stay.nights}</td>
                    <td>{formatCurrency(stay.totalPrice)}</td>
                    <td>{formatCurrency(stay.totalFee || 0)}</td>
                    <td>{formatCurrency(stay.discount || 0)}</td>
                    <td>
                      {stay.finalAmount != null
                        ? formatCurrency(stay.finalAmount)
                        : stay.status === "COMPLETED"
                          ? formatCurrency(
                              stay.totalPrice + (stay.totalFee || 0) - (stay.discount || 0)
                            )
                          : "-"}
                    </td>
                    <td>{stay.rescheduleCount || 0}</td>
                    <td>
                      <span className={`status-badge status-${stay.status.toLowerCase()}`}>
                        {stay.status}
                      </span>
                    </td>
                    <td>
                      <div className="action-group">
                        {stay.status === "BOOKED" && (
                          <>
                            <button
                              type="button"
                              className="success"
                              onClick={() => openCompleteForm(stay)}
                            >
                              Hoàn tất
                            </button>
                            <button
                              type="button"
                              className="info"
                              onClick={() => openRescheduleForm(stay)}
                            >
                              Đổi lịch
                            </button>
                            {confirmCancelId === stay.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmCancel(stay.id)}
                                  disabled={cancellingId === stay.id}
                                >
                                  {cancellingId === stay.id ? "Đang huỷ..." : "Xác nhận huỷ"}
                                </button>
                                <button
                                  type="button"
                                  className="secondary"
                                  onClick={() => setConfirmCancelId(null)}
                                  disabled={cancellingId === stay.id}
                                >
                                  Không
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="secondary"
                                onClick={() => setConfirmCancelId(stay.id)}
                              >
                                Huỷ đơn
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          className="outline"
                          onClick={() => handleViewHistory(stay)}
                        >
                          Lịch sử
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {historyStay && (
        <div className="card">
          <div className="card-header-row">
            <h3>
              Lịch sử đổi lịch đơn #{historyStay.id} — {historyStay.petName} (Tổng phí:{" "}
              {formatCurrency(historyStay.totalFee || 0)} | Số lần đổi:{" "}
              {historyStay.rescheduleCount || 0})
            </h3>
            <button type="button" className="secondary" onClick={() => setHistoryStay(null)}>
              Đóng
            </button>
          </div>
          {loadingHistory ? (
            <p>Đang tải lịch sử đổi lịch...</p>
          ) : historyItems.length === 0 ? (
            <p>Đơn này chưa có lịch sử đổi lịch nào.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Lần</th>
                  <th>Ngày cũ</th>
                  <th>Ngày mới</th>
                  <th>Số ngày báo trước</th>
                  <th>Phí đổi</th>
                  <th>Ngày thực hiện</th>
                </tr>
              </thead>
              <tbody>
                {historyItems.map((item, idx) => (
                  <tr key={item.id}>
                    <td>{idx + 1}</td>
                    <td>{item.oldCheckInDate}</td>
                    <td>{item.newCheckInDate}</td>
                    <td>{item.daysNotice} ngày</td>
                    <td>{formatCurrency(item.fee)}</td>
                    <td>{item.rescheduledDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="card">
        <h3>Báo cáo công suất và doanh thu theo ngày</h3>
        <form className="filter-row" onSubmit={handleReportSubmit}>
          <input
            type="date"
            value={reportDate}
            onChange={(e) => setReportDate(e.target.value)}
            required
          />
          <button type="submit" disabled={loadingReport}>
            {loadingReport ? "Đang tải..." : "Xem báo cáo"}
          </button>
        </form>

        {dailyReport && (
          <div className="report-grid">
            <div className="report-box">
              <div className="report-label">Công suất SMALL ({dailyReport.date})</div>
              <div className="report-value">
                Đã dùng: {dailyReport.small.used}/{dailyReport.small.capacity} | Còn trống:{" "}
                {dailyReport.small.available}
              </div>
            </div>
            <div className="report-box">
              <div className="report-label">Công suất LARGE ({dailyReport.date})</div>
              <div className="report-value">
                Đã dùng: {dailyReport.large.used}/{dailyReport.large.capacity} | Còn trống:{" "}
                {dailyReport.large.available}
              </div>
            </div>
            <div className="report-box">
              <div className="report-label">Số đơn hoàn tất</div>
              <div className="report-value">{dailyReport.completedCount} đơn</div>
            </div>
            <div className="report-box">
              <div className="report-label">Doanh thu gốc</div>
              <div className="report-value">{formatCurrency(dailyReport.totalBaseRevenue)}</div>
            </div>
            <div className="report-box">
              <div className="report-label">Tổng phí đổi lịch</div>
              <div className="report-value">{formatCurrency(dailyReport.totalRescheduleFee)}</div>
            </div>
            <div className="report-box">
              <div className="report-label">Tổng giảm giá</div>
              <div className="report-value">{formatCurrency(dailyReport.totalDiscount)}</div>
            </div>
            <div className="report-box report-highlight">
              <div className="report-label">Doanh thu thực thu</div>
              <div className="report-value">{formatCurrency(dailyReport.totalRevenue)}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
