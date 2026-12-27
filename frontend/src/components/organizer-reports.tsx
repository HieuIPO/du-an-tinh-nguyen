"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileSpreadsheet,
  UserRound,
  UsersRound,
  XCircle,
} from "lucide-react";
import {
  certificateAnchorBffPath,
  certificateDownloadName,
  certificateFileBffPath,
  certificateIssueBffPath,
} from "@/lib/certificate-contract";
import { paginateRows } from "@/lib/organizer-real-data";
import { isValidGuid } from "@/lib/report-contract";
import type { Activity } from "@/types/domain";

type ReportRow = {
  registrationId?: string;
  certificateId?: string | null;
  certificateAnchorStatus?: string | null;
  name: string;
  code: string;
  qrScanned: boolean;
  confirmedHours: number | null;
  confirmed: boolean;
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
  apiMode = true,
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
  const activityPool = apiActivities ?? [];
  const [activityId, setActivityId] = useState(apiSelectedId || activityPool[0]?.id || "");
  const [pageSize, setPageSize] = useState("10");
  const [currentPage, setCurrentPage] = useState(1);
  const [issuedMap, setIssuedMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const row of apiRows ?? []) {
      if (row.registrationId && row.certificateId) initial[row.registrationId] = row.certificateId;
    }
    return initial;
  });
  const [issuingId, setIssuingId] = useState<string | null>(null);
  const [anchoringCertId, setAnchoringCertId] = useState<string | null>(null);
  const [anchoredMap, setAnchoredMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const row of apiRows ?? []) {
      if (row.certificateId && row.certificateAnchorStatus === "Anchored") {
        initial[row.certificateId] = true;
      }
    }
    return initial;
  });
  const [bulkIssuing, setBulkIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string>("");

  if (activityPool.length === 0) {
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

  const stats = apiStats ?? { approved: 0, attended: 0, totalHours: 0 };
  const rows = apiRows ?? [];

  const eligibleUnissued = rows.filter(
    (r) => r.confirmed && (r.confirmedHours ?? 0) > 0 && r.registrationId && !issuedMap[r.registrationId],
  );

  async function issueSingle(registrationId: string): Promise<boolean> {
    if (!isValidGuid(registrationId)) return false;
    setIssueError("");
    setIssuingId(registrationId);
    try {
      const response = await fetch(certificateIssueBffPath(registrationId), {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: unknown } | null;
        throw new Error(typeof data?.error === "string" ? data.error : "Không thể cấp phiếu lúc này.");
      }
      const meta = (await response.json()) as { id?: unknown };
      if (typeof meta.id !== "string" || !isValidGuid(meta.id)) {
        throw new Error("Máy chủ trả mã phiếu không hợp lệ.");
      }
      const certId = meta.id;
      setIssuedMap((prev) => ({ ...prev, [registrationId]: certId }));
      return true;
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : "Không thể cấp phiếu lúc này.");
      return false;
    } finally {
      setIssuingId(null);
    }
  }

  async function anchorSingle(certificateId: string) {
    if (!isValidGuid(certificateId) || anchoringCertId) return;
    setIssueError("");
    setAnchoringCertId(certificateId);
    try {
      const response = await fetch(certificateAnchorBffPath(certificateId), {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: unknown } | null;
        throw new Error(typeof data?.error === "string" ? data.error : "Không thể ký số Sepolia lúc này.");
      }
      setAnchoredMap((prev) => ({ ...prev, [certificateId]: true }));
    } catch (err) {
      setIssueError(err instanceof Error ? err.message : "Không thể ký số Sepolia lúc này.");
    } finally {
      setAnchoringCertId(null);
    }
  }

  async function issueAll() {
    if (bulkIssuing || eligibleUnissued.length === 0) return;
    setBulkIssuing(true);
    setIssueError("");
    for (const row of eligibleUnissued) {
      if (row.registrationId) {
        const ok = await issueSingle(row.registrationId);
        if (!ok) break;
      }
    }
    setBulkIssuing(false);
  }

  const pagination = paginateRows(rows, currentPage, Number(pageSize));
  const visibleRows = pagination.items;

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
          {eligibleUnissued.length > 0 && (
            <button
              type="button"
              className="button button-secondary rep-export-btn"
              disabled={bulkIssuing || issuingId !== null}
              onClick={() => void issueAll()}
            >
              <Award size={16} aria-hidden="true" />
              {bulkIssuing ? "Đang cấp phiếu…" : `Cấp phiếu tất cả (${eligibleUnissued.length})`}
            </button>
          )}
          <a className="button button-primary rep-export-btn" href={`/ban-to-chuc/bao-cao/export?activity=${encodeURIComponent(activityId)}`}><FileSpreadsheet size={16} aria-hidden="true" />Xuất Excel</a>
        </div>
      </div>

      {issueError && (
        <p className="notice" role="alert" style={{ marginBottom: 12 }}>
          {issueError}
        </p>
      )}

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
                <th>Phiếu xác nhận</th>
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
                    {r.confirmed ? (
                      <span className="rep-pill is-green">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Có mặt
                      </span>
                    ) : (
                      <span className="rep-pill is-red">
                        <XCircle size={14} aria-hidden="true" />
                        Vắng mặt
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
                  <td>
                    {r.confirmed && (r.confirmedHours ?? 0) > 0 && r.registrationId ? (
                      issuedMap[r.registrationId] ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                          <span className="rep-pill is-green">
                            <CheckCircle2 size={14} aria-hidden="true" />
                            Đã cấp phiếu
                          </span>
                          <a
                            className="button button-secondary button-sm"
                            href={certificateFileBffPath(issuedMap[r.registrationId])}
                            download={certificateDownloadName(issuedMap[r.registrationId])}
                          >
                            Tải PDF
                          </a>
                          {!anchoredMap[issuedMap[r.registrationId]] && (
                            <button
                              type="button"
                              className="button button-primary button-sm"
                              disabled={anchoringCertId === issuedMap[r.registrationId]}
                              onClick={() => void anchorSingle(issuedMap[r.registrationId!])}
                            >
                              {anchoringCertId === issuedMap[r.registrationId] ? "Đang ký số…" : "Ký số Sepolia"}
                            </button>
                          )}
                          <Link
                            className="button button-secondary button-sm"
                            href={`/xac-minh-chung-nhan?id=${issuedMap[r.registrationId]}`}
                          >
                            {anchoredMap[issuedMap[r.registrationId]] ? "Đã ký · Xác minh" : "Xác minh"}
                          </Link>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="button button-primary button-sm"
                          disabled={bulkIssuing || issuingId === r.registrationId}
                          onClick={() => void issueSingle(r.registrationId!)}
                        >
                          {issuingId === r.registrationId ? "Đang cấp…" : "Cấp phiếu"}
                        </button>
                      )
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
              {!visibleRows.length && <tr><td colSpan={7}>Chưa có kết quả tham gia cho hoạt động này.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="rep-mobile-list">
        {!visibleRows.length && <p>Chưa có kết quả tham gia cho hoạt động này.</p>}
        {visibleRows.map((r) => (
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
                  <span className={`rep-pill ${r.confirmed ? "is-green" : "is-red"}`}>
                    {r.confirmed ? "Có mặt" : "Vắng mặt"}
                  </span>
                  <span className={`rep-pill ${r.confirmed ? "is-green" : "is-amber"}`}>
                    {r.confirmed ? "Đã xác nhận" : "Chưa xác nhận"}
                  </span>
                </div>
                {r.confirmed && (r.confirmedHours ?? 0) > 0 && r.registrationId && (
                  <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    {issuedMap[r.registrationId] ? (
                      <>
                        <a
                          className="button button-secondary button-sm"
                          href={certificateFileBffPath(issuedMap[r.registrationId])}
                          download={certificateDownloadName(issuedMap[r.registrationId])}
                        >
                          Tải PDF
                        </a>
                        {!anchoredMap[issuedMap[r.registrationId]] && (
                          <button
                            type="button"
                            className="button button-primary button-sm"
                            disabled={anchoringCertId === issuedMap[r.registrationId]}
                            onClick={() => void anchorSingle(issuedMap[r.registrationId!])}
                          >
                            {anchoringCertId === issuedMap[r.registrationId] ? "Đang ký số…" : "Ký số Sepolia"}
                          </button>
                        )}
                        <Link
                          className="button button-secondary button-sm"
                          href={`/xac-minh-chung-nhan?id=${issuedMap[r.registrationId]}`}
                        >
                          {anchoredMap[issuedMap[r.registrationId]] ? "Đã ký · Xác minh" : "Xác minh"}
                        </Link>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="button button-primary button-sm"
                        disabled={bulkIssuing || issuingId === r.registrationId}
                        onClick={() => void issueSingle(r.registrationId!)}
                      >
                        {issuingId === r.registrationId ? "Đang cấp…" : "Cấp phiếu"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            <strong className="rep-mobile-hours">{r.confirmedHours !== null ? `${r.confirmedHours} giờ` : "–"}</strong>
          </article>
        ))}
      </div>

      <div className="rep-pagination">
        <div className="rep-page-size">
          <span>Hiển thị</span>
          <select aria-label="Số dòng hiển thị" value={pageSize} onChange={(e) => { setPageSize(e.target.value); setCurrentPage(1); }}>
            <option value="10">10</option>
            <option value="20">20</option>
            <option value="50">50</option>
          </select>
          <span>{pagination.from} – {pagination.to} / {rows.length}</span>
        </div>

        <div className="rep-page-nums">
          <button type="button" aria-label="Trang trước" disabled={pagination.page === 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          {Array.from({ length: pagination.pages }, (_, index) => index + 1).map((n) => (
            <button
              key={n}
              type="button"
              className={pagination.page === n ? "is-active" : undefined}
              onClick={() => setCurrentPage(n)}
            >
              {n}
            </button>
          ))}
          <button type="button" aria-label="Trang sau" disabled={pagination.page === pagination.pages} onClick={() => setCurrentPage((p) => Math.min(pagination.pages, p + 1))}>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
