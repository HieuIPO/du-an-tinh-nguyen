"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { finalizeActivityAction, setManualAttendanceAction } from "@/app/(portal)/ban-to-chuc/diem-danh/actions";
import type { Activity, Registration } from "@/types/domain";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Info,
  Lock,
  QrCode,
  Search,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { activities } from "@/data/mock";
import { matchesText } from "@/lib/foundation";

type AttendanceRow = {
  registrationId?: string;
  name: string;
  code: string;
  qrScanned: boolean;
  expectedHours: number;
  confirmedHours: number | null;
  confirmed: boolean;
};

const initialAttendance: AttendanceRow[] = [
  { name: "Nguyễn Hoàng Nam", code: "22110001", qrScanned: true, expectedHours: 4, confirmedHours: 4, confirmed: true },
  { name: "Trần Thị Ngọc Ánh", code: "22110027", qrScanned: true, expectedHours: 4, confirmedHours: null, confirmed: false },
  { name: "Lê Minh Đức", code: "22110045", qrScanned: false, expectedHours: 4, confirmedHours: null, confirmed: false },
  { name: "Phạm Quỳnh Như", code: "22110063", qrScanned: true, expectedHours: 4, confirmedHours: 4, confirmed: true },
  { name: "Đỗ Thành Đạt", code: "22110078", qrScanned: true, expectedHours: 4, confirmedHours: null, confirmed: false },
];

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function SampleQrGraphic() {
  return (
    <svg className="att-qr-svg" viewBox="0 0 84 84" width="84" height="84" aria-label="Mã QR phiên điểm danh">
      <rect width="84" height="84" rx="8" fill="#ffffff" />
      <rect x="6" y="6" width="22" height="22" rx="3" fill="none" stroke="#142238" strokeWidth="4" />
      <rect x="13" y="13" width="8" height="8" fill="#142238" />
      <rect x="56" y="6" width="22" height="22" rx="3" fill="none" stroke="#142238" strokeWidth="4" />
      <rect x="63" y="13" width="8" height="8" fill="#142238" />
      <rect x="6" y="56" width="22" height="22" rx="3" fill="none" stroke="#142238" strokeWidth="4" />
      <rect x="13" y="63" width="8" height="8" fill="#142238" />
      <path
        d="M35 8h6v6h-6zM45 8h5v10h-5zM35 20h10v6H35zM8 35h10v6H8zM24 35h6v10h-6zM36 35h12v6H36zM54 35h8v6h-8zM68 35h10v6H68zM10 47h8v5h-8zM36 47h6v10h-6zM48 47h12v5H48zM66 47h12v10H66zM35 63h10v6H35zM51 60h8v8h-8zM64 64h14v14H64zM45 73h14v5H45z"
        fill="#142238"
      />
    </svg>
  );
}

export function OrganizerAttendance({
  apiMode = false,
  apiActivities,
  apiSelectedId,
  apiRegistrations,
}: {
  apiMode?: boolean;
  apiActivities?: Activity[];
  apiSelectedId?: string;
  apiRegistrations?: Registration[];
}) {
  const activityPool = apiMode && apiActivities?.length ? apiActivities : activities;
  const [activityId, setActivityId] = useState(apiSelectedId || activityPool[0].id);
  const selectedActivity = activityPool.find((a) => a.id === activityId) ?? activityPool[0];
  const seededRows: AttendanceRow[] = apiMode && apiRegistrations
    ? apiRegistrations.map((r) => ({
        registrationId: r.id,
        name: r.studentName,
        code: r.studentCode ?? r.studentId.slice(0, 8),
        qrScanned: Boolean(r.checkedInAt),
        expectedHours: selectedActivity.expectedHours,
        confirmedHours: r.recordedHours,
        confirmed: r.attendanceStatus === "present",
      }))
    : initialAttendance;

  const [rows, setRows] = useState<AttendanceRow[]>(seededRows);
  const [query, setQuery] = useState("");
  const [qrFilter, setQrFilter] = useState<"all" | "scanned" | "unscanned">("all");
  const [confirmFilter, setConfirmFilter] = useState<"all" | "confirmed" | "pending">("all");
  const [selectedCodes, setSelectedCodes] = useState<string[]>(apiMode ? [] : ["22110001"]);
  const [showFinalizeModal, setShowFinalizeModal] = useState(false);
  const [finalized, setFinalized] = useState(selectedActivity.status === "completed");
  const [, startTransition] = useTransition();

  const filtered = rows.filter((r) => {
    if (qrFilter === "scanned" && !r.qrScanned) return false;
    if (qrFilter === "unscanned" && r.qrScanned) return false;
    if (confirmFilter === "confirmed" && !r.confirmed) return false;
    if (confirmFilter === "pending" && r.confirmed) return false;
    if (query.trim() && !matchesText(`${r.name} ${r.code}`, query)) return false;
    return true;
  });

  const visibleCodes = filtered.map((r) => r.code);
  const allVisibleSelected = visibleCodes.length > 0 && visibleCodes.every((c) => selectedCodes.includes(c));

  function toggleOne(code: string) {
    setSelectedCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  }

  function toggleAll() {
    if (allVisibleSelected) {
      setSelectedCodes((prev) => prev.filter((c) => !visibleCodes.includes(c)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...visibleCodes])));
    }
  }

  function applyConfirm(nextConfirmed: boolean) {
    if (finalized || selectedCodes.length === 0) return;
    const set = new Set(selectedCodes);
    const targets = rows.filter((r) => set.has(r.code) && r.registrationId);
    setRows((prev) =>
      prev.map((r) =>
        set.has(r.code)
          ? { ...r, confirmed: nextConfirmed, confirmedHours: nextConfirmed ? r.expectedHours : null }
          : r,
      ),
    );
    if (apiMode && targets.length > 0) {
      startTransition(async () => {
        for (const row of targets) {
          const fd = new FormData();
          fd.set("registrationId", row.registrationId as string);
          fd.set("activityId", selectedActivity.id);
          fd.set("attendanceStatus", nextConfirmed ? "present" : "absent");
          fd.set("reason", nextConfirmed ? "Xác nhận tham gia trên cổng Ban tổ chức" : "Hủy xác nhận tham gia");
          await setManualAttendanceAction(
            row.registrationId as string,
            selectedActivity.id,
            { error: "", success: "", updatedAt: "" },
            fd,
          );
        }
      });
    }
  }

  return (
    <div className="att-page">
      <header className="att-head">
        <p className="att-eyebrow">BAN TỔ CHỨC</p>
        <div className="att-title-row">
          <Link href="/ban-to-chuc/tong-quan" className="att-mobile-back" aria-label="Quay lại Tổng quan">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1>Điểm danh &amp; kết quả</h1>
          <TitleSparkle />
        </div>
        <span className="att-accent-bar" aria-hidden="true" />
        <p>Quản lý điểm danh, xác nhận hoàn thành và chốt kết quả hoạt động.</p>
      </header>

      <div className="att-selector-row">
        <span className="att-selector-label">Chọn hoạt động</span>
        <div className="att-select-box">
          <CalendarDays size={16} aria-hidden="true" />
          <select
            aria-label="Chọn hoạt động"
            value={activityId}
            onChange={(e) => {
              setActivityId(e.target.value);
              setFinalized(false);
            }}
          >
            {activityPool.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </div>
        <span className={`att-live-pill${finalized ? " is-finalized" : ""}`}>
          <span className="att-live-dot" aria-hidden="true" />
          {finalized ? "Đã chốt kết quả" : "Đang diễn ra"}
        </span>
      </div>

      <div className="att-top-grid">
        <section className="att-card att-qr-card" aria-label="Phiên điểm danh QR">
          <div className="att-card-title">
            <QrCode size={18} aria-hidden="true" />
            <h2>Phiên điểm danh (QR)</h2>
          </div>
          <div className="att-qr-body">
            <SampleQrGraphic />
            <div className="att-qr-meta">
              <p className="att-qr-status">
                <span className="att-live-dot" aria-hidden="true" />
                {finalized ? "Đã đóng phiên" : "Đang hoạt động"}
              </p>
              <p>
                <QrCode size={14} aria-hidden="true" />
                <span>
                  Mã phiên: <strong>CNX-230325</strong>
                </span>
              </p>
              <p>
                <Clock3 size={14} aria-hidden="true" />
                <span>Bắt đầu: 07:00, 14/12/2026</span>
              </p>
              <p>
                <Clock3 size={14} aria-hidden="true" />
                <span>Kết thúc: 11:30, 14/12/2026</span>
              </p>
            </div>
          </div>
        </section>

        <section className="att-card att-legend-card" aria-label="Phân biệt 2 trạng thái">
          <div className="att-card-title">
            <Info size={18} aria-hidden="true" />
            <h2>Phân biệt 2 trạng thái</h2>
          </div>
          <ul className="att-legend-list">
            <li>
              <CheckCircle2 size={16} className="is-green" aria-hidden="true" />
              <span>
                <strong>Đã quét QR:</strong> Đã điểm danh có mặt tại hoạt động.
              </span>
            </li>
            <li>
              <CheckCircle2 size={16} className="is-amber" aria-hidden="true" />
              <span>
                <strong>Đã xác nhận hoàn thành:</strong> Đã được BTC xác nhận hoàn thành và được ghi nhận số giờ.
              </span>
            </li>
          </ul>
        </section>
      </div>

      <div className="att-filters">
        <label className="att-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo họ tên, mã sinh viên..."
            aria-label="Tìm theo họ tên, mã sinh viên"
          />
        </label>

        <div className="att-filter-select">
          <select aria-label="Lọc trạng thái QR" value={qrFilter} onChange={(e) => setQrFilter(e.target.value as typeof qrFilter)}>
            <option value="all">Tất cả trạng thái QR</option>
            <option value="scanned">Đã quét QR</option>
            <option value="unscanned">Chưa quét QR</option>
          </select>
        </div>

        <div className="att-filter-select">
          <select
            aria-label="Lọc trạng thái xác nhận"
            value={confirmFilter}
            onChange={(e) => setConfirmFilter(e.target.value as typeof confirmFilter)}
          >
            <option value="all">Tất cả trạng thái xác nhận</option>
            <option value="confirmed">Đã xác nhận</option>
            <option value="pending">Chưa xác nhận</option>
          </select>
        </div>

        <span className="att-total-label">68 sinh viên</span>
      </div>

      <section className="att-table-card" aria-label="Danh sách điểm danh">
        <div className="att-table-scroll">
          <table className="att-table">
            <thead>
              <tr>
                <th className="att-col-check">
                  <input type="checkbox" aria-label="Chọn tất cả" checked={allVisibleSelected} onChange={toggleAll} />
                </th>
                <th>Họ tên</th>
                <th>Mã sinh viên</th>
                <th>Trạng thái điểm danh (QR)</th>
                <th>Số giờ dự kiến</th>
                <th>Số giờ xác nhận</th>
                <th>Trạng thái xác nhận</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.code}>
                  <td className="att-col-check">
                    <input
                      type="checkbox"
                      aria-label={`Chọn ${r.name}`}
                      checked={selectedCodes.includes(r.code)}
                      onChange={() => toggleOne(r.code)}
                    />
                  </td>
                  <td>
                    <div className="att-student-cell">
                      <span className="att-avatar" aria-hidden="true">
                        <UserRound size={15} />
                      </span>
                      <strong>{r.name}</strong>
                    </div>
                  </td>
                  <td>{r.code}</td>
                  <td>
                    {r.qrScanned ? (
                      <span className="att-pill is-green">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Đã quét QR
                      </span>
                    ) : (
                      <span className="att-pill is-red">
                        <XCircle size={14} aria-hidden="true" />
                        Chưa quét QR
                      </span>
                    )}
                  </td>
                  <td className="att-hours-strong">{r.expectedHours} giờ</td>
                  <td className="att-hours-strong">{r.confirmedHours !== null ? `${r.confirmedHours} giờ` : "–"}</td>
                  <td>
                    {r.confirmed ? (
                      <span className="att-pill is-green">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Đã xác nhận
                      </span>
                    ) : (
                      <span className="att-pill is-amber">
                        <Clock3 size={14} aria-hidden="true" />
                        Chưa xác nhận
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="att-mobile-list">
        {filtered.map((r) => (
          <article key={r.code} className="att-mobile-card">
            <div className="att-mobile-left">
              <span className="att-avatar" aria-hidden="true">
                <UserRound size={16} />
              </span>
              <div>
                <div className="att-mobile-top">
                  <strong>{r.name}</strong>
                  <span>{r.code}</span>
                </div>
                <div className="att-mobile-pills">
                  <span className={`att-pill ${r.qrScanned ? "is-green" : "is-red"}`}>
                    {r.qrScanned ? "Đã quét QR" : "Chưa quét QR"}
                  </span>
                  <span className={`att-pill ${r.confirmed ? "is-green" : "is-amber"}`}>
                    {r.confirmed ? "Đã xác nhận" : "Chưa xác nhận"}
                  </span>
                </div>
              </div>
            </div>
            <strong className="att-mobile-hours">{r.confirmedHours !== null ? `${r.confirmedHours} giờ` : "–"}</strong>
          </article>
        ))}
      </div>

      <div className="att-action-bar">
        <label className="att-action-select">
          <input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} />
          <span>Đã chọn {selectedCodes.length} sinh viên</span>
        </label>

        <div className="att-action-buttons">
          <button
            type="button"
            className="button button-primary att-btn-confirm"
            disabled={finalized || selectedCodes.length === 0}
            onClick={() => applyConfirm(true)}
          >
            <Check size={15} aria-hidden="true" />
            Xác nhận hoàn thành
          </button>
          <button
            type="button"
            className="att-btn-unconfirm"
            disabled={finalized || selectedCodes.length === 0}
            onClick={() => applyConfirm(false)}
          >
            <X size={15} aria-hidden="true" />
            Hủy xác nhận
          </button>
          <button
            type="button"
            className="button button-primary att-btn-finalize"
            disabled={finalized}
            onClick={() => setShowFinalizeModal(true)}
          >
            <Lock size={15} aria-hidden="true" />
            {finalized ? "Đã chốt kết quả" : "Chốt kết quả"}
          </button>
        </div>
      </div>

      {showFinalizeModal && (
        <div className="att-modal-backdrop" role="presentation" onClick={() => setShowFinalizeModal(false)}>
          <div
            className="att-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="att-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="att-modal-head">
              <h2 id="att-modal-title">Chốt kết quả hoạt động</h2>
              <button type="button" aria-label="Đóng hộp thoại" onClick={() => setShowFinalizeModal(false)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="att-modal-warn">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Sau khi chốt kết quả:</strong>
                <ul>
                  <li>Không thể chỉnh sửa điểm danh, xác nhận hoàn thành và số giờ.</li>
                  <li>Kết quả sẽ được dùng để ghi nhận giờ tình nguyện cho sinh viên.</li>
                </ul>
              </div>
            </div>

            <p className="att-modal-question">
              Bạn có chắc chắn muốn chốt kết quả hoạt động &ldquo;{selectedActivity.title}&rdquo; không?
            </p>

            <div className="att-modal-actions">
              <button type="button" className="att-modal-cancel" onClick={() => setShowFinalizeModal(false)}>
                Hủy
              </button>
              <button
                type="button"
                className="button button-primary att-modal-submit"
                onClick={() => {
                  setFinalized(true);
                  setShowFinalizeModal(false);
                  if (apiMode) {
                    startTransition(async () => {
                      const fd = new FormData();
                      fd.set("activityId", selectedActivity.id);
                      await finalizeActivityAction(selectedActivity.id, { error: "", success: "", result: null }, fd);
                    });
                  }
                }}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                Chốt kết quả
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
