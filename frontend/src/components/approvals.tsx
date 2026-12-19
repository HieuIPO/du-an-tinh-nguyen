"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { changeRegistration } from "@/app/(portal)/workflow-actions";
import {
  computeAutoSelectPendingCodes,
  isActivityOverdueWithPending,
} from "@/lib/organizer-pipeline";
import type { Activity, Registration } from "@/types/domain";
import {
  AlertTriangle,
  ArrowUpDown,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  Home,
  MapPin,
  Search,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import { activities } from "@/data/mock";
import { matchesText } from "@/lib/foundation";
import { dateLabel, timeLabel } from "@/lib/ui-format";
import { ActivityImage } from "./ui";

type RegStatus = "pending" | "approved" | "rejected";

type SampleRegistration = {
  id?: string;
  activityId: string;
  name: string;
  code: string;
  className: string;
  date: string;
  createdAtMs: number;
  status: RegStatus;
};

const initialRows: SampleRegistration[] = [
  { activityId: "chu-nhat-xanh", name: "Nguyễn Văn Minh", code: "CNTT231001", className: "CNTT23A", date: "10/12/2026 · 14:28", createdAtMs: Date.parse("2026-12-10T14:28:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Trần Thị Ngọc Anh", code: "CNTT231045", className: "CNTT23B", date: "10/12/2026 · 15:07", createdAtMs: Date.parse("2026-12-10T15:07:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Lê Đức Huy", code: "QTKD231020", className: "QTKD23A", date: "10/12/2026 · 15:21", createdAtMs: Date.parse("2026-12-10T15:21:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Phạm Thị Mai", code: "CNTT231078", className: "CNTT23A", date: "10/12/2026 · 16:03", createdAtMs: Date.parse("2026-12-10T16:03:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Đặng Quốc Bảo", code: "KTPM231015", className: "KTPM23A", date: "10/12/2026 · 16:17", createdAtMs: Date.parse("2026-12-10T16:17:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Võ Thị Thanh Trúc", code: "CNTT231089", className: "CNTT23C", date: "11/12/2026 · 08:14", createdAtMs: Date.parse("2026-12-11T08:14:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Huỳnh Gia Khánh", code: "QTKD231033", className: "QTKD23B", date: "11/12/2026 · 09:02", createdAtMs: Date.parse("2026-12-11T09:02:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Nguyễn Thảo Vy", code: "CNTT231092", className: "CNTT23B", date: "11/12/2026 · 09:35", createdAtMs: Date.parse("2026-12-11T09:35:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Trần Minh Khoa", code: "KTPM231041", className: "KTPM23B", date: "11/12/2026 · 10:11", createdAtMs: Date.parse("2026-12-11T10:11:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Lê Thị Kim Ngân", code: "CNTT231103", className: "CNTT23C", date: "11/12/2026 · 10:27", createdAtMs: Date.parse("2026-12-11T10:27:00+07:00"), status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Bùi Hoàng Nam", code: "CNTT231012", className: "CNTT23A", date: "09/12/2026 · 11:05", createdAtMs: Date.parse("2026-12-09T11:05:00+07:00"), status: "approved" },
  { activityId: "chu-nhat-xanh", name: "Đỗ Minh Thư", code: "QTKD231008", className: "QTKD23A", date: "09/12/2026 · 13:40", createdAtMs: Date.parse("2026-12-09T13:40:00+07:00"), status: "approved" },
  { activityId: "chu-nhat-xanh", name: "Ngô Tấn Phát", code: "KTPM231009", className: "KTPM23A", date: "09/12/2026 · 16:52", createdAtMs: Date.parse("2026-12-09T16:52:00+07:00"), status: "rejected" },
  { activityId: "hien-mau", name: "Lý Gia Hân", code: "CNTT231120", className: "CNTT23B", date: "11/12/2026 · 09:15", createdAtMs: Date.parse("2026-12-11T09:15:00+07:00"), status: "pending" },
  { activityId: "hien-mau", name: "Vương Quốc Huy", code: "KTPM231055", className: "KTPM23A", date: "11/12/2026 · 10:42", createdAtMs: Date.parse("2026-12-11T10:42:00+07:00"), status: "pending" },
  { activityId: "hien-mau", name: "Phan Ngọc Linh", code: "CNTT231066", className: "CNTT23A", date: "10/12/2026 · 14:10", createdAtMs: Date.parse("2026-12-10T14:10:00+07:00"), status: "approved" },
  { activityId: "tiep-suc", name: "Trịnh Quang Vinh", code: "CNTT231144", className: "CNTT23C", date: "12/12/2026 · 08:20", createdAtMs: Date.parse("2026-12-12T08:20:00+07:00"), status: "pending" },
  { activityId: "tiep-suc", name: "Mai Phương Thảo", code: "QTKD231071", className: "QTKD23B", date: "12/12/2026 · 09:05", createdAtMs: Date.parse("2026-12-12T09:05:00+07:00"), status: "approved" },
  { activityId: "trong-cay", name: "Hoàng Gia Bảo", code: "CNTT231031", className: "CNTT23A", date: "20/11/2026 · 15:18", createdAtMs: Date.parse("2026-11-20T15:18:00+07:00"), status: "approved" },
];

const validStatuses = new Set(["all", "pending", "approved", "rejected"]);

export function Approvals({
  search = "",
  status = "pending",
  id = "chu-nhat-xanh",
  apiMode = false,
  apiActivities,
  apiRegistrations,
  serverNowMs = 0,
}: {
  search?: string;
  status?: string;
  id?: string;
  apiMode?: boolean;
  apiActivities?: Activity[];
  apiRegistrations?: Registration[];
  serverNowMs?: number;
}) {
  const router = useRouter();
  const [clientNowMs] = useState(() => Date.now());
  const activityPool = apiMode ? (apiActivities ?? []) : activities;
  const initialActivity = activityPool.find((a) => a.id === id)?.id ?? activityPool[0]?.id ?? "";
  const initialStatus = (validStatuses.has(status) ? status : "pending") as "all" | RegStatus;

  const seededRows: SampleRegistration[] = apiMode
    ? (apiRegistrations ?? []).map((r) => {
        const ms = Date.parse(r.createdAt);
        return {
          id: r.id,
          activityId: r.activityId,
          name: r.studentName,
          code: r.studentCode ?? r.studentId.slice(0, 8),
          className: "—",
          date: `${dateLabel(r.createdAt)} · ${timeLabel(r.createdAt)}`,
          createdAtMs: Number.isFinite(ms) ? ms : 0,
          status: r.status === "cancelled" ? "rejected" : r.status,
        };
      })
    : initialRows;

  const [rows, setRows] = useState<SampleRegistration[]>(seededRows);
  const [activityId, setActivityId] = useState(initialActivity);
  const [statusTab, setStatusTab] = useState<"all" | RegStatus>(initialStatus);
  const [query, setQuery] = useState(search);
  const [classFilter, setClassFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const selected = activityPool.find((a) => a.id === activityId) ?? activityPool[0];

  if (apiMode && !selected) {
    return (
      <div className="approvals-page">
        <div className="appr-head">
          <div>
            <p className="appr-breadcrumb">
              <Home size={14} aria-hidden="true" />
              <ChevronRight size={13} aria-hidden="true" />
              <span>Duyệt đăng ký</span>
            </p>
            <h1>Duyệt đăng ký</h1>
            <p className="appr-subtitle">Xét duyệt sinh viên đăng ký tham gia các hoạt động đang mở đăng ký.</p>
          </div>
        </div>
        <section className="panel" style={{ padding: "28px 24px", textAlign: "center", display: "grid", gap: 10, justifyItems: "center" }}>
          <CalendarDays size={28} style={{ color: "var(--primary)" }} aria-hidden="true" />
          <h2 style={{ fontSize: 18, margin: 0 }}>Chưa có hoạt động đang mở đăng ký</h2>
          <p style={{ margin: 0, color: "var(--text-secondary)", maxWidth: 520 }}>
            Chỉ các hoạt động ở trạng thái <strong>Đang mở đăng ký</strong> mới hiển thị tại đây. Bạn có thể mở đăng ký hoặc tạo hoạt động mới trong mục Quản lý hoạt động.
          </p>
          <Link className="button button-primary button-sm" href="/ban-to-chuc/hoat-dong">
            Đi tới Quản lý hoạt động
          </Link>
        </section>
      </div>
    );
  }

  const eventRows = rows.filter((r) => r.activityId === selected.id);
  const classes = Array.from(new Set(eventRows.map((r) => r.className))).sort();

  const count = (s: RegStatus) => eventRows.filter((r) => r.status === s).length;
  const approvedCount = apiMode ? Math.max(selected.approvedCount, count("approved")) : count("approved");
  const pendingCount = count("pending");
  const isOverdue = isActivityOverdueWithPending(selected, pendingCount, serverNowMs || clientNowMs);

  const filtered = eventRows
    .filter((r) => {
      if (statusTab !== "all" && r.status !== statusTab) return false;
      if (classFilter !== "all" && r.className !== classFilter) return false;
      if (query.trim() && !matchesText(`${r.name} ${r.code} ${r.className}`, query)) return false;
      return true;
    })
    .sort((a, b) => (sortOrder === "asc" ? a.createdAtMs - b.createdAtMs : b.createdAtMs - a.createdAtMs));

  const visibleCodes = filtered.map((r) => r.code);
  const allVisibleSelected = visibleCodes.length > 0 && visibleCodes.every((c) => selectedCodes.includes(c));
  const selectedPendingCount = filtered.filter((r) => selectedCodes.includes(r.code) && r.status === "pending").length;
  const exceedsCapacity = approvedCount + selectedPendingCount > selected.capacity;

  function toggleOne(code: string) {
    setSelectedCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  }

  function toggleAllVisible() {
    if (allVisibleSelected) {
      setSelectedCodes((prev) => prev.filter((c) => !visibleCodes.includes(c)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...visibleCodes])));
    }
  }

  function handleSelectToCapacity() {
    const autoCodes = computeAutoSelectPendingCodes(eventRows, selected.capacity, approvedCount);
    setSelectedCodes(autoCodes);
    if (autoCodes.length === 0) {
      setToast({
        type: "error",
        text: approvedCount >= selected.capacity
          ? "Hoạt động đã đủ số lượng sinh viên dự kiến."
          : "Không có đơn chờ duyệt nào để chọn.",
      });
    } else {
      setToast({
        type: "success",
        text: `Đã chọn ${autoCodes.length} sinh viên đăng ký sớm nhất theo chỉ tiêu còn lại.`,
      });
    }
  }

  function updateStatus(
    codes: string[],
    nextStatus: "approved" | "rejected",
    customReason?: string,
  ) {
    const codeSet = new Set(codes);
    const targetIds = rows
      .filter((r) => r.activityId === selected.id && codeSet.has(r.code) && r.id)
      .map((r) => r.id as string);
    const previousRows = rows;

    setRows((prev) =>
      prev.map((r) => (r.activityId === selected.id && codeSet.has(r.code) ? { ...r, status: nextStatus } : r)),
    );
    setSelectedCodes((prev) => prev.filter((c) => !codeSet.has(c)));

    if (!apiMode || targetIds.length === 0) {
      setToast({
        type: "success",
        text: nextStatus === "approved" ? "Đã duyệt đăng ký thành công!" : "Đã từ chối đăng ký.",
      });
      return;
    }

    startTransition(async () => {
      for (const regId of targetIds) {
        const fd = new FormData();
        if (nextStatus === "rejected") {
          fd.set("reason", customReason || "Không đủ điều kiện hoặc hết chỉ tiêu.");
        }
        const res = await changeRegistration(regId, nextStatus, { error: "", success: "" }, fd);
        if (res.error) {
          setRows(previousRows);
          setToast({ type: "error", text: res.error });
          return;
        }
      }
      setToast({
        type: "success",
        text: nextStatus === "approved"
          ? `Đã duyệt ${targetIds.length} đăng ký thành công!`
          : `Đã từ chối ${targetIds.length} đăng ký.`,
      });
      router.refresh();
    });
  }

  const tabs: { key: "all" | RegStatus; label: string; count: number }[] = [
    { key: "all", label: "Tất cả", count: eventRows.length },
    { key: "pending", label: "Chờ duyệt", count: pendingCount },
    { key: "approved", label: "Đã duyệt", count: count("approved") },
    { key: "rejected", label: "Đã từ chối", count: count("rejected") },
  ];

  return (
    <div className="approvals-page">
      <div className="appr-head">
        <div>
          <p className="appr-breadcrumb">
            <Home size={14} aria-hidden="true" />
            <ChevronRight size={13} aria-hidden="true" />
            <span>Duyệt đăng ký</span>
          </p>
          <h1>Duyệt đăng ký</h1>
          <p className="appr-subtitle">Xét duyệt sinh viên đăng ký tham gia các hoạt động đang mở đăng ký.</p>
        </div>

        {toast && (
          <div className={`appr-toast${toast.type === "error" ? " is-error" : ""}`} role={toast.type === "error" ? "alert" : "status"}>
            {toast.type === "error" ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            <span>{toast.text}</span>
            <button type="button" aria-label="Đóng thông báo" onClick={() => setToast(null)}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="appr-controls">
        <div className="appr-control-group">
          <label htmlFor="approval-activity">Chọn hoạt động (Đang mở đăng ký)</label>
          <div className="appr-select-box">
            <CalendarDays size={16} aria-hidden="true" />
            <select
              id="approval-activity"
              value={selected.id}
              onChange={(e) => {
                const nextId = e.target.value;
                setActivityId(nextId);
                setClassFilter("all");
                setSelectedCodes([]);
                if (apiMode) {
                  router.push(`/ban-to-chuc/dang-ky?activity=${nextId}`);
                }
              }}
            >
              {activityPool.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="appr-control-group">
          <span className="appr-control-label">Trạng thái đăng ký</span>
          <div className="appr-status-tabs" role="tablist" aria-label="Trạng thái đăng ký">
            {tabs.map((tab) => {
              const isActive = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={isActive ? "is-active" : undefined}
                  onClick={() => {
                    setStatusTab(tab.key);
                    setSelectedCodes([]);
                  }}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isOverdue && (
        <div className="appr-overdue-banner" role="alert">
          <div className="appr-overdue-copy">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              <strong>Hoạt động đã đến giờ bắt đầu</strong> nhưng vẫn còn <strong>{pendingCount}</strong> đơn chờ duyệt. Bạn nên xử lý dứt điểm trước khi điểm danh:
            </span>
          </div>
          <div className="appr-overdue-actions">
            <button
              type="button"
              className="appr-btn-approve"
              disabled={pending}
              onClick={() =>
                updateStatus(
                  eventRows.filter((r) => r.status === "pending").map((r) => r.code),
                  "approved",
                )
              }
            >
              <Check size={14} aria-hidden="true" />
              Duyệt nhanh tất cả ({pendingCount})
            </button>
            <button
              type="button"
              className="appr-btn-reject"
              disabled={pending}
              onClick={() =>
                updateStatus(
                  eventRows.filter((r) => r.status === "pending").map((r) => r.code),
                  "rejected",
                  "Quá thời gian xét duyệt trước khi hoạt động bắt đầu.",
                )
              }
            >
              <X size={14} aria-hidden="true" />
              Từ chối đơn quá hạn
            </button>
          </div>
        </div>
      )}

      <section className="appr-activity-card" aria-label="Thông tin hoạt động đang chọn">
        <ActivityImage activity={selected} sizes="140px" />
        <div className="appr-activity-main">
          <h2>{selected.title}</h2>
          <div className="appr-activity-meta">
            <span>
              <CalendarDays size={14} aria-hidden="true" />
              {dateLabel(selected.startsAt)} · {timeLabel(selected.startsAt)}
            </span>
            <span>
              <MapPin size={14} aria-hidden="true" />
              {selected.location}
            </span>
          </div>
        </div>

        <div className="appr-activity-stat">
          <UsersRound size={17} aria-hidden="true" />
          <div>
            <span>Đã duyệt</span>
            <strong>
              {approvedCount} / {selected.capacity}
            </strong>
          </div>
        </div>

        <div className="appr-activity-stat">
          <Clock3 size={17} aria-hidden="true" />
          <div>
            <span>Giờ dự kiến</span>
            <strong>{selected.expectedHours} giờ</strong>
          </div>
        </div>

        <Link className="appr-detail-btn" href={`/ban-to-chuc/hoat-dong/${selected.id}/chinh-sua`}>
          Xem chi tiết <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </section>

      <div className="appr-subbar">
        <label className="appr-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo họ tên, mã sinh viên hoặc lớp..."
            aria-label="Tìm theo họ tên, mã sinh viên hoặc lớp"
          />
        </label>

        <div className="appr-class-select">
          <select
            aria-label="Lọc theo lớp"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="all">Lớp: Tất cả</option>
            {classes.map((cls) => (
              <option key={cls} value={cls}>
                Lớp: {cls}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="appr-sort-btn"
          onClick={() => setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))}
        >
          <ArrowUpDown size={14} aria-hidden="true" />
          {sortOrder === "asc" ? "Đăng ký sớm nhất" : "Đăng ký mới nhất"}
        </button>

        <span className="appr-count-note">
          {filtered.length === 0 ? "Hiển thị 0 đăng ký" : `Hiển thị 1 – ${filtered.length} trên ${filtered.length} đăng ký`}
        </span>
      </div>

      {exceedsCapacity && (
        <p className="notice" role="status" style={{ marginBottom: 12 }}>
          Đang chọn vượt sức chứa dự kiến ({approvedCount + selectedPendingCount}/{selected.capacity}). Bạn vẫn có thể chọn thêm hoặc tăng sức chứa tại mục Chỉnh sửa hoạt động nếu cần.
        </p>
      )}

      <section className="appr-table-card" aria-label="Danh sách đăng ký">
        <div className="appr-table-scroll">
          <table className="appr-table">
            <thead>
              <tr>
                <th className="appr-col-check">
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả dòng hiển thị"
                    checked={allVisibleSelected}
                    onChange={toggleAllVisible}
                  />
                </th>
                <th>STT</th>
                <th>Họ và tên</th>
                <th>Mã sinh viên</th>
                <th>Lớp</th>
                <th>Ngày giờ đăng ký</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => (
                <tr key={r.code}>
                  <td className="appr-col-check">
                    <input
                      type="checkbox"
                      aria-label={`Chọn ${r.name}`}
                      checked={selectedCodes.includes(r.code)}
                      onChange={() => toggleOne(r.code)}
                    />
                  </td>
                  <td className="appr-col-idx">{i + 1}</td>
                  <td>
                    <strong>{r.name}</strong>
                  </td>
                  <td>{r.code}</td>
                  <td>{r.className}</td>
                  <td>{r.date}</td>
                  <td>
                    <span className={`appr-status-pill is-${r.status}`}>
                      {r.status === "pending" ? "Chờ duyệt" : r.status === "approved" ? "Đã duyệt" : "Đã từ chối"}
                    </span>
                  </td>
                  <td>
                    {r.status === "pending" ? (
                      <div className="appr-row-actions">
                        <button
                          type="button"
                          className="appr-btn-approve"
                          disabled={pending}
                          onClick={() => updateStatus([r.code], "approved")}
                        >
                          <Check size={14} aria-hidden="true" />
                          Duyệt
                        </button>
                        <button
                          type="button"
                          className="appr-btn-reject"
                          disabled={pending}
                          onClick={() => updateStatus([r.code], "rejected")}
                        >
                          <X size={14} aria-hidden="true" />
                          Từ chối
                        </button>
                      </div>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div className="appr-empty">
              <p>Không có đăng ký nào phù hợp với bộ lọc hiện tại.</p>
            </div>
          )}
        </div>

        <div className="appr-bulk-bar">
          <div className="appr-bulk-left">
            <label className="appr-bulk-check">
              <input type="checkbox" checked={allVisibleSelected} onChange={toggleAllVisible} />
              <span>Chọn tất cả ({filtered.length})</span>
            </label>
            <button
              type="button"
              className="appr-auto-select-btn"
              disabled={pending || pendingCount === 0}
              onClick={handleSelectToCapacity}
            >
              <Sparkles size={14} aria-hidden="true" />
              Chọn đủ số lượng ({Math.min(pendingCount, Math.max(0, selected.capacity - approvedCount))})
            </button>
          </div>

          <div className="appr-bulk-right">
            <span>
              Đã chọn: <strong>{selectedCodes.length}</strong>
            </span>
            <button
              type="button"
              className="appr-bulk-approve"
              disabled={pending || selectedCodes.length === 0}
              onClick={() => updateStatus(selectedCodes, "approved")}
            >
              <Check size={14} aria-hidden="true" />
              Duyệt đã chọn
            </button>
            <button
              type="button"
              className="appr-bulk-reject"
              disabled={pending || selectedCodes.length === 0}
              onClick={() => updateStatus(selectedCodes, "rejected")}
            >
              <X size={14} aria-hidden="true" />
              Từ chối đã chọn
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
