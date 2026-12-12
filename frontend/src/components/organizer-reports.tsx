"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileSpreadsheet,
  Loader2,
  UserRound,
  UsersRound,
  X,
  XCircle,
} from "lucide-react";
import { activities } from "@/data/mock";
import type { Activity } from "@/types/domain";

type ReportRow = {
  name: string;
  code: string;
  qrScanned: boolean;
  confirmedHours: number | null;
  confirmed: boolean;
};

const reportRows: ReportRow[] = [
  { name: "Nguyễn Hoàng Nam", code: "22110001", qrScanned: true, confirmedHours: 4, confirmed: true },
  { name: "Trần Thị Ngọc Ánh", code: "22110027", qrScanned: true, confirmedHours: null, confirmed: false },
  { name: "Lê Minh Đức", code: "22110045", qrScanned: false, confirmedHours: null, confirmed: false },
  { name: "Phạm Quỳnh Như", code: "22110063", qrScanned: true, confirmedHours: 4, confirmed: true },
  { name: "Đỗ Thành Đạt", code: "22110078", qrScanned: true, confirmedHours: null, confirmed: false },
];

const reportStats: Record<string, { approved: number; attended: number; totalHours: number }> = {
  "chu-nhat-xanh": { approved: 68, attended: 56, totalHours: 224 },
  "hien-mau": { approved: 120, attended: 108, totalHours: 432 },
  "tiep-suc": { approved: 85, attended: 76, totalHours: 1216 },
  "trong-cay": { approved: 95, attended: 92, totalHours: 368 },
};

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function OrganizerReports({
  apiMode = false,
  apiActivities,
  apiSelectedId,
  apiStats,
  apiRows,
}: {
  apiMode?: boolean;
  apiActivities?: Activity[];
  apiSelectedId?: string;
  apiStats?: { approved: number; attended: number; totalHours: number };
  apiRows?: ReportRow[];
}) {
  const router = useRouter();
  const activityPool = apiMode ? (apiActivities ?? []) : activities;
  const [activityId, setActivityId] = useState(apiSelectedId || activityPool[0]?.id || "");
  const [exportState, setExportState] = useState<"idle" | "exporting" | "success" | "error">("idle");
  const [pageSize, setPageSize] = useState("10");
  const [currentPage, setCurrentPage] = useState(1);

  if (apiMode && activityPool.length === 0) {
    return (
      <div className="rep-page">
        <div className="rep-head">
          <div>
            <p className="rep-eyebrow">BAN TỔ CHỨC</p>
            <div className="rep-title-row">
              <Link href="/ban-to-chuc/tong-quan" className="rep-mobile-back" aria-label="Quay lại Tổng quan">
                <ArrowLeft size={20} aria-hidden="true" />
              </Link>
              <h1>Báo cáo &amp; Excel</h1>
              <TitleSparkle />
            </div>
            <span className="rep-accent-bar" aria-hidden="true" />
            <p>Xem kết quả tổng hợp và xuất file Excel của các hoạt động đã điểm danh xong.</p>
          </div>
        </div>
        <section className="panel" style={{ padding: "28px 24px", textAlign: "center", display: "grid", gap: 10, justifyItems: "center" }}>
          <FileSpreadsheet size={28} style={{ color: "var(--primary)" }} aria-hidden="true" />
          <h2 style={{ fontSize: 18, margin: 0 }}>Chưa có hoạt động đã chốt điểm danh</h2>
          <p style={{ margin: 0, color: "var(--text-secondary)", maxWidth: 520 }}>
            Chỉ những hoạt động đã hoàn tất điểm danh và chốt kết quả mới xuất hiện tại mục Báo cáo &amp; Excel.
          </p>
          <Link className="button button-primary button-sm" href="/ban-to-chuc/diem-danh">
            Đi tới Điểm danh &amp; kết quả
          </Link>
        </section>
      </div>
    );
  }

  const stats = apiMode && apiStats ? apiStats : (reportStats[activityId] ?? { approved: 68, attended: 56, totalHours: 224 });
  const visibleRows = apiMode && apiRows ? apiRows : reportRows;

  return (
    <div className="rep-page">
      <div className="rep-head">
        <div>
          <p className="rep-eyebrow">BAN TỔ CHỨC</p>
          <div className="rep-title-row">
            <Link href="/ban-to-chuc/tong-quan" className="rep-mobile-back" aria-label="Quay lại Tổng quan">
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
            <h1>Báo cáo &amp; Excel</h1>
            <TitleSparkle />
          </div>
          <span className="rep-accent-bar" aria-hidden="true" />
          <p>Xem kết quả tổng hợp và xuất file Excel của hoạt động.</p>
        </div>

        {exportState === "error" && (
          <div className="rep-toast is-error" role="alert">
            <XCircle size={18} aria-hidden="true" />
            <span>Không thể xuất Excel. Vui lòng thử lại sau ít phút.</span>
            <button type="button" aria-label="Đóng thông báo" onClick={() => setExportState("idle")}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        {exportState === "success" && (
          <div className="rep-toast is-success" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>Đã tạo tệp Excel mẫu cho hoạt động đang chọn.</span>
            <button type="button" aria-label="Đóng thông báo" onClick={() => setExportState("idle")}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="rep-selector-row">
        <span className="rep-selector-label">Chọn hoạt động</span>
        <div className="rep-select-box">
          <CalendarDays size={16} aria-hidden="true" />
          <select
            aria-label="Chọn hoạt động"
            value={activityId}
            onChange={(e) => {
              const nextId = e.target.value;
              setActivityId(nextId);
              if (apiMode) {
                router.push(`/ban-to-chuc/bao-cao?activity=${nextId}`);
              }
            }}
          >
            {activityPool.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="rep-kpis" aria-label="Số liệu báo cáo">
        <article className="rep-kpi-card">
          <span className="rep-kpi-icon is-amber" aria-hidden="true">
            <UsersRound size={22} />
          </span>
          <div>
            <span>Số được duyệt</span>
            <strong>{stats.approved}</strong>
          </div>
        </article>

        <article className="rep-kpi-card">
          <span className="rep-kpi-icon is-green" aria-hidden="true">
            <CheckCircle2 size={22} />
          </span>
          <div>
            <span>Số có mặt</span>
            <strong>{stats.attended}</strong>
          </div>
        </article>

        <article className="rep-kpi-card">
          <span className="rep-kpi-icon is-amber" aria-hidden="true">
            <Clock3 size={22} />
          </span>
          <div>
            <span>Tổng giờ đã xác nhận</span>
            <strong>{stats.totalHours} giờ</strong>
          </div>
        </article>
      </section>

      <div className="rep-export-bar">
        <h2>Kết quả tham gia ({stats.approved})</h2>
        <div className="rep-export-actions">
          {apiMode ? (
            <a
              className="button button-primary rep-export-btn"
              href={`/ban-to-chuc/bao-cao/export?activityId=${encodeURIComponent(activityId)}`}
            >
              <FileSpreadsheet size={16} aria-hidden="true" />
              Xuất Excel
            </a>
          ) : (
            <button
              type="button"
              className="button button-primary rep-export-btn"
              onClick={() => setExportState("success")}
            >
              <FileSpreadsheet size={16} aria-hidden="true" />
              Xuất Excel
            </button>
          )}
          <button
            type="button"
            className={`rep-state-chip is-loading${exportState === "exporting" ? " is-active" : ""}`}
            onClick={() => setExportState("exporting")}
          >
            <Loader2 size={15} aria-hidden="true" />
            Đang xuất...
          </button>
          <button
            type="button"
            className={`rep-state-chip is-error${exportState === "error" ? " is-active" : ""}`}
            onClick={() => setExportState("error")}
          >
            <XCircle size={15} aria-hidden="true" />
            Xuất thất bại
          </button>
        </div>
      </div>

      <section className="rep-table-card" aria-label="Bảng kết quả tham gia">
        <div className="rep-table-scroll">
          <table className="rep-table">
            <thead>
              <tr>
                <th className="rep-col-check">
                  <input type="checkbox" aria-label="Chọn tất cả" />
                </th>
                <th>Họ tên</th>
                <th>Mã sinh viên</th>
                <th>Trạng thái điểm danh</th>
                <th>Số giờ xác nhận</th>
                <th>Trạng thái xác nhận</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((r) => (
                <tr key={r.code}>
                  <td className="rep-col-check">
                    <input type="checkbox" aria-label={`Chọn ${r.name}`} />
                  </td>
                  <td>
                    <div className="rep-student-cell">
                      <span className="rep-avatar" aria-hidden="true">
                        <UserRound size={15} />
                      </span>
                      <strong>{r.name}</strong>
                    </div>
                  </td>
                  <td>{r.code}</td>
                  <td>
                    {r.qrScanned ? (
                      <span className="rep-pill is-green">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Đã quét QR
                      </span>
                    ) : (
                      <span className="rep-pill is-red">
                        <XCircle size={14} aria-hidden="true" />
                        Chưa quét QR
                      </span>
                    )}
                  </td>
                  <td className="rep-hours-strong">{r.confirmedHours !== null ? `${r.confirmedHours} giờ` : "–"}</td>
                  <td>
                    {r.confirmed ? (
                      <span className="rep-pill is-green">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Đã xác nhận
                      </span>
                    ) : (
                      <span className="rep-pill is-amber">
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

      <div className="rep-mobile-list">
        {visibleRows.slice(0, 2).map((r) => (
          <article key={r.code} className="rep-mobile-card">
            <div className="rep-mobile-left">
              <span className="rep-avatar" aria-hidden="true">
                <UserRound size={16} />
              </span>
              <div>
                <div className="rep-mobile-top">
                  <strong>{r.name}</strong>
                  <span>{r.code}</span>
                </div>
                <div className="rep-mobile-pills">
                  <span className={`rep-pill ${r.qrScanned ? "is-green" : "is-red"}`}>
                    {r.qrScanned ? "Đã quét QR" : "Chưa quét QR"}
                  </span>
                  <span className={`rep-pill ${r.confirmed ? "is-green" : "is-amber"}`}>
                    {r.confirmed ? "Đã xác nhận" : "Chưa xác nhận"}
                  </span>
                </div>
              </div>
            </div>
            <strong className="rep-mobile-hours">{r.confirmedHours !== null ? `${r.confirmedHours} giờ` : "–"}</strong>
          </article>
        ))}
      </div>

      <div className="rep-pagination">
        <div className="rep-page-size">
          <span>Hiển thị</span>
          <select aria-label="Số dòng hiển thị" value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
            <option value="10">10</option>
            <option value="20">20</option>
            <option value="50">50</option>
          </select>
          <span>1 – 10 / {stats.approved}</span>
        </div>

        <div className="rep-page-nums">
          <button type="button" aria-label="Trang trước" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <button
              key={n}
              type="button"
              className={currentPage === n ? "is-active" : undefined}
              onClick={() => setCurrentPage(n)}
            >
              {n}
            </button>
          ))}
          <button type="button" aria-label="Trang sau" onClick={() => setCurrentPage((p) => Math.min(7, p + 1))}>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
