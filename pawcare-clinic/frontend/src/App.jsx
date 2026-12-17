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
  const [banner, setBanner] = useState(null);
  const [loadingStays, setLoadingStays] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState("");
  const [rescheduling, setRescheduling] = useState(false);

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

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setToday(data.today || "2026-12-20"))
      .catch(() => setBanner({ type: "err", text: "Chưa kết nối được Backend tại cổng 8080." }));
    fetchStays("", "");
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
      if (rescheduleTarget && rescheduleTarget.id === stayId) {
        setRescheduleTarget(null);
      }
      await fetchStays();
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi huỷ đơn lưu trú." });
    } finally {
      setCancellingId(null);
    }
  }

  function openRescheduleForm(stay) {
    setConfirmCancelId(null);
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
    } catch {
      setBanner({ type: "err", text: "Lỗi kết nối khi đổi lịch." });
    } finally {
      setRescheduling(false);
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

  function notifyNotConnected(featureName) {
    setBanner({
      type: "err",
      text: `Chức năng "${featureName}" chưa được cài đặt và ghép nối API.`,
    });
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

        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Thú cưng</th>
              <th>Chủ nuôi</th>
              <th>Chuồng</th>
              <th>Ngày nhận</th>
              <th>Số đêm</th>
              <th>Tổng tiền</th>
              <th>Phí đổi</th>
              <th>Số lần đổi</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loadingStays ? (
              <tr>
                <td colSpan="11">Đang tải danh sách đơn lưu trú...</td>
              </tr>
            ) : stays.length === 0 ? (
              <tr>
                <td colSpan="11">Không có đơn lưu trú nào phù hợp.</td>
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
        <div className="filter-row">
          <input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
          <button type="button" onClick={() => notifyNotConnected("Báo cáo ngày")}>
            Xem báo cáo
          </button>
        </div>
      </div>
    </div>
  );
}
