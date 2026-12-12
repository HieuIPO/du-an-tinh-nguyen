"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { changeRegistration } from "@/app/(portal)/workflow-actions";
import type { Activity, Registration } from "@/types/domain";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  Home,
  MapPin,
  Search,
  UsersRound,
  X,
} from "lucide-react";
import { activities } from "@/data/mock";
import { matchesText } from "@/lib/foundation";
import { dateLabel } from "@/lib/ui-format";
import { ActivityImage } from "./ui";

type RegStatus = "pending" | "approved" | "rejected";

type SampleRegistration = {
  id?: string;
  activityId: string;
  name: string;
  code: string;
  className: string;
  date: string;
  status: RegStatus;
};

const initialRows: SampleRegistration[] = [
  { activityId: "chu-nhat-xanh", name: "Nguyễn Văn Minh", code: "CNTT231001", className: "CNTT23A", date: "10/12/2026 14:28", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Trần Thị Ngọc Anh", code: "CNTT231045", className: "CNTT23B", date: "10/12/2026 15:07", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Lê Đức Huy", code: "QTKD231020", className: "QTKD23A", date: "10/12/2026 15:21", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Phạm Thị Mai", code: "CNTT231078", className: "CNTT23A", date: "10/12/2026 16:03", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Đặng Quốc Bảo", code: "KTPM231015", className: "KTPM23A", date: "10/12/2026 16:17", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Võ Thị Thanh Trúc", code: "CNTT231089", className: "CNTT23C", date: "11/12/2026 08:14", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Huỳnh Gia Khánh", code: "QTKD231033", className: "QTKD23B", date: "11/12/2026 09:02", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Nguyễn Thảo Vy", code: "CNTT231092", className: "CNTT23B", date: "11/12/2026 09:35", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Trần Minh Khoa", code: "KTPM231041", className: "KTPM23B", date: "11/12/2026 10:11", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Lê Thị Kim Ngân", code: "CNTT231103", className: "CNTT23C", date: "11/12/2026 10:27", status: "pending" },
  { activityId: "chu-nhat-xanh", name: "Bùi Hoàng Nam", code: "CNTT231012", className: "CNTT23A", date: "09/12/2026 11:05", status: "approved" },
  { activityId: "chu-nhat-xanh", name: "Đỗ Minh Thư", code: "QTKD231008", className: "QTKD23A", date: "09/12/2026 13:40", status: "approved" },
  { activityId: "chu-nhat-xanh", name: "Ngô Tấn Phát", code: "KTPM231009", className: "KTPM23A", date: "09/12/2026 16:52", status: "rejected" },
  { activityId: "hien-mau", name: "Lý Gia Hân", code: "CNTT231120", className: "CNTT23B", date: "11/12/2026 09:15", status: "pending" },
  { activityId: "hien-mau", name: "Vương Quốc Huy", code: "KTPM231055", className: "KTPM23A", date: "11/12/2026 10:42", status: "pending" },
  { activityId: "hien-mau", name: "Phan Ngọc Linh", code: "CNTT231066", className: "CNTT23A", date: "10/12/2026 14:10", status: "approved" },
  { activityId: "tiep-suc", name: "Trịnh Quang Vinh", code: "CNTT231144", className: "CNTT23C", date: "12/12/2026 08:20", status: "pending" },
  { activityId: "tiep-suc", name: "Mai Phương Thảo", code: "QTKD231071", className: "QTKD23B", date: "12/12/2026 09:05", status: "approved" },
  { activityId: "trong-cay", name: "Hoàng Gia Bảo", code: "CNTT231031", className: "CNTT23A", date: "20/11/2026 15:18", status: "approved" },
];

const validStatuses = new Set(["all", "pending", "approved", "rejected"]);

export function Approvals({
  search = "",
  status = "pending",
  id = "chu-nhat-xanh",
  apiMode = false,
  apiActivities,
  apiRegistrations,
}: {
  search?: string;
  status?: string;
  id?: string;
  apiMode?: boolean;
  apiActivities?: Activity[];
  apiRegistrations?: Registration[];
}) {
  const activityPool = apiMode && apiActivities?.length ? apiActivities : activities;
  const initialActivity = activityPool.find((a) => a.id === id)?.id ?? activityPool[0].id;
  const initialStatus = (validStatuses.has(status) ? status : "pending") as "all" | RegStatus;

  const seededRows: SampleRegistration[] = apiMode && apiRegistrations
    ? apiRegistrations.map((r) => ({
        id: r.id,
        activityId: r.activityId,
        name: r.studentName,
        code: r.studentCode ?? r.studentId.slice(0, 8),
        className: "—",
        date: dateLabel(r.createdAt),
        status: r.status === "cancelled" ? "rejected" : r.status,
      }))
    : initialRows;

  const [rows, setRows] = useState<SampleRegistration[]>(seededRows);
  const [activityId, setActivityId] = useState(initialActivity);
  const [statusTab, setStatusTab] = useState<"all" | RegStatus>(initialStatus);
  const [query, setQuery] = useState(search);
  const [classFilter, setClassFilter] = useState("all");
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const selected = activityPool.find((a) => a.id === activityId) ?? activityPool[0];
  const eventRows = rows.filter((r) => r.activityId === selected.id);
  const classes = Array.from(new Set(eventRows.map((r) => r.className))).sort();

  const count = (s: RegStatus) => eventRows.filter((r) => r.status === s).length;

  const filtered = eventRows.filter((r) => {
    if (statusTab !== "all" && r.status !== statusTab) return false;
    if (classFilter !== "all" && r.className !== classFilter) return false;
    if (query.trim() && !matchesText(`${r.name} ${r.code} ${r.className}`, query)) return false;
    return true;
  });

  const visibleCodes = filtered.map((r) => r.code);
  const allVisibleSelected = visibleCodes.length > 0 && visibleCodes.every((c) => selectedCodes.includes(c));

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

  function updateStatus(codes: string[], nextStatus: "approved" | "rejected") {
    const codeSet = new Set(codes);
    const targetIds = rows
      .filter((r) => r.activityId === selected.id && codeSet.has(r.code) && r.id)
      .map((r) => r.id as string);
    setRows((prev) =>
      prev.map((r) => (r.activityId === selected.id && codeSet.has(r.code) ? { ...r, status: nextStatus } : r)),
    );
    setSelectedCodes((prev) => prev.filter((c) => !codeSet.has(c)));
    setToast(nextStatus === "approved" ? "Đã duyệt đăng ký thành công!" : "Đã từ chối đăng ký.");
    if (apiMode && targetIds.length > 0) {
      startTransition(async () => {
        for (const regId of targetIds) {
          const fd = new FormData();
          if (nextStatus === "rejected") fd.set("reason", "Không đủ điều kiện hoặc hết chỉ tiêu.");
          await changeRegistration(regId, nextStatus, { error: "", success: "" }, fd);
        }
      });
    }
  }

  const tabs: { key: "all" | RegStatus; label: string; count: number }[] = [
    { key: "all", label: "Tất cả", count: eventRows.length },
    { key: "pending", label: "Chờ duyệt", count: count("pending") },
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
          <p className="appr-subtitle">Xét duyệt sinh viên đăng ký tham gia các hoạt động tình nguyện.</p>
        </div>

        {toast && (
          <div className="appr-toast" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{toast}</span>
            <button type="button" aria-label="Đóng thông báo" onClick={() => setToast(null)}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="appr-controls">
        <div className="appr-control-group">
          <label htmlFor="approval-activity">Chọn hoạt động</label>
          <div className="appr-select-box">
            <CalendarDays size={16} aria-hidden="true" />
            <select
              id="approval-activity"
              value={selected.id}
              onChange={(e) => {
                setActivityId(e.target.value);
                setClassFilter("all");
                setSelectedCodes([]);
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

      <section className="appr-activity-card" aria-label="Thông tin hoạt động đang chọn">
        <ActivityImage activity={selected} sizes="140px" />
        <div className="appr-activity-main">
          <h2>{selected.title}</h2>
          <div className="appr-activity-meta">
            <span>
              <CalendarDays size={14} aria-hidden="true" />
              {dateLabel(selected.startsAt)}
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
              {selected.approvedCount} / {selected.capacity}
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

        <span className="appr-count-note">
          {filtered.length === 0 ? "Hiển thị 0 đăng ký" : `Hiển thị 1 – ${filtered.length} trên ${filtered.length} đăng ký`}
        </span>
      </div>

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
                <th>Ngày đăng ký</th>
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
                          onClick={() => updateStatus([r.code], "approved")}
                        >
                          <Check size={14} aria-hidden="true" />
                          Duyệt
                        </button>
                        <button
                          type="button"
                          className="appr-btn-reject"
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
          <label className="appr-bulk-check">
            <input type="checkbox" checked={allVisibleSelected} onChange={toggleAllVisible} />
            <span>Chọn tất cả ({filtered.length})</span>
          </label>

          <div className="appr-bulk-right">
            <span>
              Đã chọn: <strong>{selectedCodes.length}</strong>
            </span>
            <button
              type="button"
              className="appr-bulk-approve"
              disabled={selectedCodes.length === 0}
              onClick={() => updateStatus(selectedCodes, "approved")}
            >
              <Check size={14} aria-hidden="true" />
              Duyệt đã chọn
            </button>
            <button
              type="button"
              className="appr-bulk-reject"
              disabled={selectedCodes.length === 0}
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
