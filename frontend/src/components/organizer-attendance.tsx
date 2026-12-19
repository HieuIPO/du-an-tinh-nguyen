"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  closeQrSessionAction,
  finalizeActivityAction,
  openQrSessionAction,
  setManualAttendanceAction,
} from "@/app/(portal)/ban-to-chuc/diem-danh/actions";
import type {
  AttendanceSessionOpened,
  AttendanceSessionSummary,
} from "@/lib/attendance-contract";
import { buildQrSvgPath, generateQrMatrix } from "@/lib/attendance-qr";
import { evaluateFinalizationReadiness } from "@/lib/attendance-rules";
import { activityStatusLabel } from "@/lib/activity-status";
import { dateLabel, timeLabel } from "@/lib/ui-format";
import type { Activity, ActivityStatus, Registration } from "@/types/domain";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Info,
  Lock,
  PowerOff,
  QrCode,
  RefreshCw,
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

function LiveQrSvg({ payload }: { payload: string }) {
  const qr = useMemo(() => {
    try {
      const matrix = generateQrMatrix(payload);
      return { size: matrix.size, path: buildQrSvgPath(matrix) };
    } catch {
      return null;
    }
  }, [payload]);

  if (!qr) return <SampleQrGraphic />;

  const viewSize = qr.size + 4;
  return (
    <svg
      className="att-qr-svg"
      viewBox={`-2 -2 ${viewSize} ${viewSize}`}
      width="104"
      height="104"
      role="img"
      aria-label={`Mã QR điểm danh ${payload}`}
    >
      <rect x="-2" y="-2" width={viewSize} height={viewSize} rx="1.5" fill="#ffffff" />
      <path d={qr.path} fill="#142238" />
    </svg>
  );
}

function statusPillText(status: ActivityStatus, finalized: boolean): string {
  if (finalized || status === "completed") return "Đã chốt kết quả";
  if (status === "open") return "Đang diễn ra";
  return activityStatusLabel(status);
}

export function OrganizerAttendance({
  apiMode = false,
  apiActivities,
  apiSelectedId,
  apiRegistrations,
  apiSessions,
  apiLoadError = "",
  showCompleted = false,
  completedCount = 0,
}: {
  apiMode?: boolean;
  apiActivities?: Activity[];
  apiSelectedId?: string;
  apiRegistrations?: Registration[];
  apiSessions?: AttendanceSessionSummary[];
  apiLoadError?: string;
  showCompleted?: boolean;
  completedCount?: number;
}) {
  const router = useRouter();
  const activityPool = apiMode ? (apiActivities ?? []) : activities;
  const [activityId, setActivityId] = useState(apiSelectedId || activityPool[0]?.id || "");
  const selectedActivity = activityPool.find((a) => a.id === activityId) ?? activityPool[0];

  const seededRows: AttendanceRow[] = apiMode && selectedActivity
    ? (apiRegistrations ?? [])
        .filter((r) => r.status === "approved")
        .map((r) => ({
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
  const [finalized, setFinalized] = useState(selectedActivity?.status === "completed");

  const [openedSession, setOpenedSession] = useState<AttendanceSessionOpened | null>(null);
  const [closedSessionIds, setClosedSessionIds] = useState<string[]>([]);
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [copiedToken, setCopiedToken] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; text: string } | null>(
    apiLoadError ? { type: "error", text: apiLoadError } : null,
  );
  const [pending, startTransition] = useTransition();
  const [mountNowMs] = useState(() => Date.now());

  const isReadOnly =
    !selectedActivity ||
    finalized ||
    selectedActivity.status === "cancelled" ||
    selectedActivity.status === "draft";

  const openSummary = useMemo(() => {
    if (!apiMode || !apiSessions?.length) return null;
    return apiSessions.find((s) => s.isOpen && !closedSessionIds.includes(s.sessionId)) ?? null;
  }, [apiMode, apiSessions, closedSessionIds]);

  const activeSession =
    openedSession && !closedSessionIds.includes(openedSession.sessionId) ? openedSession : null;

  const finalizationReadiness = useMemo(() => {
    if (!apiMode || !selectedActivity) return null;
    const effectiveSessions = [
      ...(apiSessions ?? []).map((s) => ({
        isOpen: s.isOpen && !closedSessionIds.includes(s.sessionId),
      })),
      ...(activeSession ? [{ isOpen: true }] : []),
    ];
    return evaluateFinalizationReadiness({
      activity: { status: selectedActivity.status, startsAt: selectedActivity.startsAt },
      sessions: effectiveSessions,
      registrations: apiRegistrations ?? [],
      nowMs: mountNowMs,
    });
  }, [apiMode, selectedActivity, apiSessions, closedSessionIds, activeSession, apiRegistrations, mountNowMs]);

  const filtered = rows.filter((r) => {
    if (qrFilter === "scanned" && !r.qrScanned) return false;
    if (qrFilter === "unscanned" && r.qrScanned) return false;
    if (confirmFilter === "confirmed" && !r.confirmed) return false;
    if (confirmFilter === "pending" && r.confirmed) return false;
    if (query.trim() && !matchesText(`${r.name} ${r.code}`, query)) return false;
    return true;
  });

  const visibleCodes = filtered.map((r) => r.code);
  const allVisibleSelected =
    visibleCodes.length > 0 && visibleCodes.every((c) => selectedCodes.includes(c));

  function toggleOne(code: string) {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  }

  function toggleAll() {
    if (allVisibleSelected) {
      setSelectedCodes((prev) => prev.filter((c) => !visibleCodes.includes(c)));
    } else {
      setSelectedCodes((prev) => Array.from(new Set([...prev, ...visibleCodes])));
    }
  }

  function handleOpenQrSession() {
    if (!apiMode || isReadOnly) return;
    setFeedback(null);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("durationMinutes", durationMinutes);
      const res = await openQrSessionAction(
        selectedActivity.id,
        { error: "", success: "", session: null },
        fd,
      );
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      if (res.session) {
        setOpenedSession(res.session);
        setCopiedToken(false);
        setFeedback({ type: "success", text: res.success });
      }
      router.refresh();
    });
  }

  function handleCloseQrSession(sessionId: string) {
    if (!apiMode) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await closeQrSessionAction(sessionId, selectedActivity.id, {
        error: "",
        success: "",
        closedSessionId: "",
      });
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setClosedSessionIds((prev) => [...prev, sessionId]);
      if (openedSession?.sessionId === sessionId) {
        setOpenedSession(null);
      }
      setFeedback({ type: "success", text: res.success });
      router.refresh();
    });
  }

  async function handleCopyToken(token: string) {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      setCopiedToken(false);
    }
  }

  function applyConfirm(nextConfirmed: boolean) {
    if (isReadOnly || selectedCodes.length === 0) return;
    const set = new Set(selectedCodes);
    const targets = rows.filter((r) => set.has(r.code) && r.registrationId);
    const previousRows = rows;

    setFeedback(null);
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
          fd.set("status", nextConfirmed ? "present" : "absent");
          fd.set(
            "reason",
            nextConfirmed ? "Xác nhận tham gia trên cổng Ban tổ chức" : "Hủy xác nhận tham gia",
          );
          const res = await setManualAttendanceAction(
            row.registrationId as string,
            selectedActivity.id,
            { error: "", success: "", updatedAt: "" },
            fd,
          );
          if (res.error) {
            setRows(previousRows);
            setFeedback({ type: "error", text: res.error });
            return;
          }
        }
        setFeedback({
          type: "success",
          text: nextConfirmed
            ? `Đã xác nhận hoàn thành cho ${targets.length} sinh viên.`
            : `Đã hủy xác nhận cho ${targets.length} sinh viên.`,
        });
        router.refresh();
      });
    }
  }

  function handleFinalize() {
    if (!apiMode) {
      setFinalized(true);
      setShowFinalizeModal(false);
      return;
    }

    setFeedback(null);
    setShowFinalizeModal(false);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("confirmFinalize", "yes");
      const res = await finalizeActivityAction(
        selectedActivity.id,
        { error: "", success: "", result: null },
        fd,
      );
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      setFinalized(true);
      setFeedback({ type: "success", text: res.success });
      router.refresh();
    });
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

      {apiMode && !selectedActivity ? (
        <section className="panel" style={{ padding: "28px 24px", textAlign: "center", display: "grid", gap: 12, justifyItems: "center" }}>
          <CalendarDays size={28} style={{ color: "var(--primary)" }} aria-hidden="true" />
          <h2 style={{ fontSize: 18, margin: 0 }}>Chưa có hoạt động đang diễn ra</h2>
          <p style={{ margin: 0, color: "var(--text-secondary)", maxWidth: 520 }}>
            Hiện chưa có hoạt động nào đã duyệt đủ hoặc đang diễn ra để điểm danh. Hoạt động sẽ tự động xuất hiện tại đây khi đã duyệt đủ sinh viên hoặc khi đến giờ bắt đầu.
          </p>
          {completedCount > 0 && !showCompleted && (
            <Link className="button button-secondary button-sm" href="/ban-to-chuc/diem-danh?showCompleted=1">
              Xem hoạt động đã chốt kết quả ({completedCount})
            </Link>
          )}
        </section>
      ) : (
        <>
      <div className="att-selector-row">
        <span className="att-selector-label">Chọn hoạt động</span>
        <div className="att-select-box">
          <CalendarDays size={16} aria-hidden="true" />
          <select
            aria-label="Chọn hoạt động"
            value={activityId}
            onChange={(e) => {
              const nextId = e.target.value;
              setActivityId(nextId);
              if (apiMode) {
                const suffix = showCompleted ? "&showCompleted=1" : "";
                router.push(`/ban-to-chuc/diem-danh?activity=${nextId}${suffix}`);
              } else {
                setFinalized(false);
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
        <span className={`att-live-pill${finalized || isReadOnly ? " is-finalized" : ""}`}>
          <span className="att-live-dot" aria-hidden="true" />
          {statusPillText(selectedActivity.status, finalized)}
        </span>
        {apiMode && completedCount > 0 && (
          <Link
            className="text-link"
            style={{ fontSize: 13 }}
            href={showCompleted ? "/ban-to-chuc/diem-danh" : "/ban-to-chuc/diem-danh?showCompleted=1"}
          >
            {showCompleted ? "Chỉ xem đang diễn ra" : `Xem cả đã chốt (${completedCount})`}
          </Link>
        )}
      </div>

      {feedback && (
        <p
          className={feedback.type === "error" ? "notice" : "form-note"}
          role={feedback.type === "error" ? "alert" : "status"}
          style={{ marginBottom: 14 }}
        >
          {feedback.text}
        </p>
      )}

      <div className="att-top-grid">
        <section className="att-card att-qr-card" aria-label="Kết thúc hoạt động và Điểm danh QR">
          <div className="att-card-title">
            <QrCode size={18} aria-hidden="true" />
            <h2>Kết thúc hoạt động &amp; Điểm danh (QR)</h2>
          </div>

          {!apiMode ? (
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
          ) : activeSession ? (
            <div className="att-qr-body">
              <LiveQrSvg payload={activeSession.qrToken} />
              <div className="att-qr-meta">
                <p className="att-qr-status">
                  <span className="att-live-dot" aria-hidden="true" />
                  Đang mở phiên điểm danh
                </p>
                <div className="att-token-row">
                  <span>
                    Mã nhập tay: <strong className="att-token-code">{activeSession.qrToken}</strong>
                  </span>
                  <button
                    type="button"
                    className="att-copy-btn"
                    onClick={() => handleCopyToken(activeSession.qrToken)}
                  >
                    <Copy size={13} aria-hidden="true" />
                    {copiedToken ? "Đã chép" : "Sao chép"}
                  </button>
                </div>
                <p>
                  <Clock3 size={14} aria-hidden="true" />
                  <span>Mở lúc: {timeLabel(activeSession.openedAt)}, {dateLabel(activeSession.openedAt)}</span>
                </p>
                <p>
                  <Clock3 size={14} aria-hidden="true" />
                  <span>Hết hạn: {timeLabel(activeSession.expiresAt)}, {dateLabel(activeSession.expiresAt)}</span>
                </p>
                <div className="att-qr-controls">
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    disabled={pending}
                    onClick={() => handleCloseQrSession(activeSession.sessionId)}
                  >
                    <PowerOff size={14} aria-hidden="true" />
                    Đóng mã QR
                  </button>
                </div>
              </div>
            </div>
          ) : openSummary ? (
            <div className="att-qr-empty">
              <p className="att-qr-status">
                <span className="att-live-dot" aria-hidden="true" />
                Đang có phiên QR mở (hết hạn lúc {timeLabel(openSummary.expiresAt)}, {dateLabel(openSummary.expiresAt)})
              </p>
              <p className="att-qr-hint">
                Vì lý do bảo mật, mã QR cũ không được hiển thị lại sau khi tải lại trang. Bạn có thể tạo mã QR mới hoặc đóng phiên hiện tại.
              </p>
              <div className="att-qr-controls">
                <select
                  aria-label="Thời lượng phiên QR"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  disabled={pending || isReadOnly}
                >
                  <option value="15">15 phút</option>
                  <option value="30">30 phút</option>
                  <option value="60">60 phút</option>
                  <option value="120">120 phút</option>
                </select>
                <button
                  type="button"
                  className="button button-primary button-sm"
                  disabled={pending || isReadOnly}
                  onClick={handleOpenQrSession}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Tạo mã QR mới
                </button>
                <button
                  type="button"
                  className="button button-secondary button-sm"
                  disabled={pending}
                  onClick={() => handleCloseQrSession(openSummary.sessionId)}
                >
                  <PowerOff size={14} aria-hidden="true" />
                  Đóng mã QR
                </button>
              </div>
            </div>
          ) : (
            <div className="att-qr-empty">
              <p className="att-qr-hint">
                {isReadOnly
                  ? "Hoạt động này đã kết thúc hoặc chưa phát hành nên không thể tạo mã QR."
                  : "Khi kết thúc buổi hoạt động, bấm nút bên dưới để tạo mã QR kèm mã số cho sinh viên điểm danh."}
              </p>
              {!isReadOnly && (
                <div className="att-qr-controls">
                  <select
                    aria-label="Thời lượng phiên QR"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    disabled={pending}
                  >
                    <option value="15">15 phút</option>
                    <option value="30">30 phút</option>
                    <option value="60">60 phút</option>
                    <option value="120">120 phút</option>
                  </select>
                  <button
                    type="button"
                    className="button button-primary button-sm"
                    disabled={pending}
                    onClick={handleOpenQrSession}
                  >
                    <QrCode size={14} aria-hidden="true" />
                    {pending ? "Đang tạo mã…" : "Kết thúc hoạt động & Hiện mã QR"}
                  </button>
                </div>
              )}
            </div>
          )}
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

        <span className="att-total-label">{filtered.length} sinh viên</span>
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
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="att-empty-row">
                    Chưa có sinh viên đã duyệt nào cho hoạt động này.
                  </td>
                </tr>
              )}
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
            disabled={isReadOnly || pending || selectedCodes.length === 0}
            onClick={() => applyConfirm(true)}
          >
            <Check size={15} aria-hidden="true" />
            Xác nhận hoàn thành
          </button>
          <button
            type="button"
            className="att-btn-unconfirm"
            disabled={isReadOnly || pending || selectedCodes.length === 0}
            onClick={() => applyConfirm(false)}
          >
            <X size={15} aria-hidden="true" />
            Hủy xác nhận
          </button>
          <button
            type="button"
            className="button button-primary att-btn-finalize"
            disabled={isReadOnly || pending}
            onClick={() => setShowFinalizeModal(true)}
          >
            <Lock size={15} aria-hidden="true" />
            {finalized ? "Đã chốt kết quả" : "Chốt kết quả & ghi nhận giờ"}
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
              <h2 id="att-modal-title">Kết thúc &amp; chốt kết quả hoạt động</h2>
              <button type="button" aria-label="Đóng hộp thoại" onClick={() => setShowFinalizeModal(false)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="att-modal-warn">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Sau khi chốt kết quả:</strong>
                <ul>
                  <li>Hoạt động chuyển sang trạng thái Đã kết thúc.</li>
                  <li>Không thể chỉnh sửa điểm danh, xác nhận hoàn thành và số giờ.</li>
                  <li>Kết quả sẽ được dùng để ghi nhận giờ tình nguyện cho sinh viên.</li>
                </ul>
              </div>
            </div>

            {apiMode && finalizationReadiness && (
              <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
                <p style={{ margin: 0, fontSize: 13 }}>
                  Có mặt: <strong>{finalizationReadiness.counts.present}</strong> · Chưa điểm danh (sẽ ghi nhận Vắng — 0 giờ):{" "}
                  <strong>{finalizationReadiness.counts.unmarked}</strong>
                </p>
                {!finalizationReadiness.canFinalize && (
                  <div className="editor-feedback-banner is-error" role="alert" style={{ marginTop: 0 }}>
                    <AlertTriangle size={16} aria-hidden="true" />
                    <div>
                      <strong>Chưa thể chốt kết quả:</strong>
                      <ul style={{ margin: "4px 0 0 18px", padding: 0 }}>
                        {finalizationReadiness.blockingReasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}

            <p className="att-modal-question">
              Bạn có chắc chắn muốn kết thúc và chốt kết quả hoạt động &ldquo;{selectedActivity.title}&rdquo; không?
            </p>

            <div className="att-modal-actions">
              <button type="button" className="att-modal-cancel" onClick={() => setShowFinalizeModal(false)}>
                Hủy
              </button>
              <button
                type="button"
                className="button button-primary att-modal-submit"
                disabled={pending || (apiMode && Boolean(finalizationReadiness && !finalizationReadiness.canFinalize))}
                onClick={handleFinalize}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                {pending ? "Đang chốt…" : "Chốt kết quả"}
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
