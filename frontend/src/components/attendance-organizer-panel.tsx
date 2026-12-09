"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import {
  closeQrSessionAction,
  finalizeActivityAction,
  loadAttendanceAuditHistoryAction,
  openQrSessionAction,
  setManualAttendanceAction,
  type CloseSessionState,
  type FinalizeActivityState,
  type ManualAttendanceState,
  type OpenSessionState,
} from "@/app/(portal)/ban-to-chuc/diem-danh/actions";
import { StatusBadge } from "@/components/activity";
import { AttendanceQrCode } from "@/components/attendance-qr-code";
import type {
  ActivityDetail,
  AttendanceAuditLog,
  AttendanceSessionSummary,
} from "@/lib/attendance-contract";
import {
  attendanceStatusClass,
  attendanceStatusLabel,
  encodeQrSessionPayload,
  evaluateFinalizationReadiness,
  formatDateTimeVi,
  formatHoursVi,
} from "@/lib/attendance-rules";
import { matchesText } from "@/lib/foundation";
import type { Registration } from "@/types/domain";
import styles from "./attendance.module.css";

const initialOpenState: OpenSessionState = { error: "", success: "", session: null };
const initialCloseState: CloseSessionState = { error: "", success: "", closedSessionId: "" };
const initialManualState: ManualAttendanceState = { error: "", success: "", updatedAt: "" };
const initialFinalizeState: FinalizeActivityState = { error: "", success: "", result: null };

function PendingButton({
  idleLabel,
  pendingLabel,
  disabled,
  className = "button button-primary",
}: {
  idleLabel: string;
  pendingLabel: string;
  disabled?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={disabled || pending}>
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}

function CloseSessionRow({
  session,
  activityId,
  isDemoMode,
}: {
  session: AttendanceSessionSummary;
  activityId: string;
  isDemoMode: boolean;
}) {
  const [state, action] = useActionState(
    closeQrSessionAction.bind(null, session.sessionId, activityId),
    initialCloseState,
  );

  const sessionStateLabel = session.isOpen ? "Đang mở" : session.closedAt ? "Đã đóng" : "Đã hết hạn";
  const sessionStateClass = session.isOpen ? "status status-open" : session.closedAt ? "status status-completed" : "status status-closed";

  return (
    <tr>
      <td>{formatDateTimeVi(session.openedAt)}</td>
      <td>{formatDateTimeVi(session.expiresAt)}</td>
      <td>{session.closedAt ? formatDateTimeVi(session.closedAt) : "Chưa đóng"}</td>
      <td>
        <span className={sessionStateClass}>{sessionStateLabel}</span>
      </td>
      <td>
        {session.isOpen && !isDemoMode ? (
          <form action={action}>
            <PendingButton
              idleLabel="Đóng phiên QR"
              pendingLabel="Đang đóng…"
              className="button button-secondary"
            />
            {state.error && (
              <p className="notice" role="alert">
                {state.error}
              </p>
            )}
          </form>
        ) : (
          <span className="muted">—</span>
        )}
      </td>
    </tr>
  );
}

function ApprovedStudentRow({
  registration,
  activityId,
  canEditAttendance,
  isDemoMode,
}: {
  registration: Registration;
  activityId: string;
  canEditAttendance: boolean;
  isDemoMode: boolean;
}) {
  const [manualState, manualAction] = useActionState(
    setManualAttendanceAction.bind(null, registration.id, activityId),
    initialManualState,
  );
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AttendanceAuditLog[] | null>(null);
  const [auditError, setAuditError] = useState("");
  const [isLoadingAudit, startAuditTransition] = useTransition();

  function fetchAuditLogs() {
    setAuditError("");
    startAuditTransition(async () => {
      const response = await loadAttendanceAuditHistoryAction(registration.id);
      if (response.error) {
        setAuditError(response.error);
        setAuditLogs([]);
      } else {
        setAuditLogs(response.logs);
      }
    });
  }

  function handleToggleAudit() {
    if (auditOpen) {
      setAuditOpen(false);
      return;
    }
    setAuditOpen(true);
    fetchAuditLogs();
  }

  return (
    <article className="registration-row">
      <div className="section-heading">
        <div>
          <h2>
            {registration.studentName}
            {registration.studentCode ? ` (${registration.studentCode})` : ""}
          </h2>
          <p className="muted">
            Điểm danh:{" "}
            <span className={attendanceStatusClass(registration.attendanceStatus)}>
              {attendanceStatusLabel(registration.attendanceStatus)}
            </span>{" "}
            {registration.checkedInAt ? `· Ghi nhận lúc ${formatDateTimeVi(registration.checkedInAt)}` : ""}
            {registration.recordedHours !== null ? ` · Số giờ: ${formatHoursVi(registration.recordedHours)} giờ` : ""}
          </p>
        </div>

        <button
          type="button"
          className="button button-secondary"
          disabled={isLoadingAudit}
          onClick={handleToggleAudit}
        >
          {isLoadingAudit ? "Đang tải…" : auditOpen ? "Ẩn lịch sử sửa" : "Xem lịch sử sửa"}
        </button>
      </div>

      {canEditAttendance && !isDemoMode && (
        <form action={manualAction} className={styles.manualGrid}>
          <div className={styles.manualFields}>
            <div>
              <label htmlFor={`status-${registration.id}`}>Trạng thái</label>
              <select
                key={`${registration.id}-${registration.attendanceStatus}`}
                id={`status-${registration.id}`}
                name="status"
                defaultValue={registration.attendanceStatus === "absent" ? "absent" : "present"}
              >
                <option value="present">Có mặt</option>
                <option value="absent">Vắng mặt</option>
              </select>
            </div>
            <div>
              <label htmlFor={`reason-${registration.id}`}>Lý do điểm danh thủ công</label>
              <input
                key={`${registration.id}-${manualState.updatedAt || "init"}`}
                id={`reason-${registration.id}`}
                name="reason"
                type="text"
                minLength={3}
                maxLength={500}
                required
                placeholder="VD: SV quên điện thoại, BTC xác nhận trực tiếp…"
              />
            </div>
            <PendingButton
              idleLabel="Lưu điểm danh"
              pendingLabel="Đang lưu…"
              className="button button-secondary"
            />
          </div>
          {manualState.error && (
            <p className="notice" role="alert">
              {manualState.error}
            </p>
          )}
          {manualState.success && (
            <p className="form-note" role="status">
              {manualState.success}
            </p>
          )}
        </form>
      )}

      {auditOpen && (
        <div className={styles.auditPanel}>
          <div className="section-heading" style={{ marginBottom: 6 }}>
            <strong>Nhật ký chỉnh sửa điểm danh</strong>
            <button
              type="button"
              className="button button-text"
              disabled={isLoadingAudit}
              onClick={fetchAuditLogs}
            >
              {isLoadingAudit ? "Đang tải…" : "Làm mới"}
            </button>
          </div>
          {auditError && (
            <p className="notice" role="alert">
              {auditError}
            </p>
          )}
          {!auditError && auditLogs && auditLogs.length === 0 && (
            <p className="form-note">
              {isDemoMode
                ? "Bản xem trước không có nhật ký chỉnh sửa."
                : "Chưa có lần chỉnh sửa điểm danh thủ công nào cho sinh viên này."}
            </p>
          )}
          {!auditError && auditLogs && auditLogs.length > 0 && (
            <ul className={styles.auditList}>
              {auditLogs.map((log) => (
                <li key={log.id} className={styles.auditItem}>
                  <div>
                    <strong>{attendanceStatusLabel(log.previousStatus)}</strong> →{" "}
                    <strong>{attendanceStatusLabel(log.newStatus)}</strong> · {formatDateTimeVi(log.changedAt)}
                  </div>
                  <div className="muted">Lý do: {log.reason}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

export function AttendanceOrganizerPanel({
  activity,
  registrations,
  sessions,
  serverNowMs,
  isDemoMode,
}: {
  activity: ActivityDetail;
  registrations: Registration[];
  sessions: AttendanceSessionSummary[];
  serverNowMs: number;
  isDemoMode: boolean;
}) {
  const [openState, openAction] = useActionState(
    openQrSessionAction.bind(null, activity.id),
    initialOpenState,
  );
  const [finalizeState, finalizeAction] = useActionState(
    finalizeActivityAction.bind(null, activity.id),
    initialFinalizeState,
  );

  const [studentQuery, setStudentQuery] = useState("");
  const [copiedTarget, setCopiedTarget] = useState<"" | "token" | "payload">("");

  const readiness = evaluateFinalizationReadiness({
    activity,
    sessions,
    registrations,
    nowMs: serverNowMs,
  });

  const canManageAttendance = activity.status === "open" || activity.status === "closed";
  const approvedRegistrations = registrations.filter((reg) => reg.status === "approved");
  const filteredApproved = studentQuery.trim()
    ? approvedRegistrations.filter((reg) =>
        matchesText(`${reg.studentName} ${reg.studentCode ?? ""}`, studentQuery),
      )
    : approvedRegistrations;

  const activeOpenedSession =
    openState.session &&
    openState.session.activityId === activity.id &&
    (sessions.find((s) => s.sessionId === openState.session?.sessionId)?.isOpen ?? openState.session.isOpen)
      ? openState.session
      : null;

  const activeQrPayload = activeOpenedSession
    ? encodeQrSessionPayload(activeOpenedSession.activityId, activeOpenedSession.qrToken)
    : "";

  async function handleCopy(text: string, target: "token" | "payload") {
    if (!navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(""), 2000);
    } catch {
      setCopiedTarget("");
    }
  }

  return (
    <>
      <section className="panel">
        <div className="section-heading">
          <div>
            <h2>{activity.title}</h2>
            <p className="muted">
              Bắt đầu: {formatDateTimeVi(activity.startsAt)} · Kết thúc: {formatDateTimeVi(activity.endsAt)} · Giờ dự
              kiến: {formatHoursVi(activity.expectedHours)} giờ
            </p>
          </div>
          <StatusBadge status={activity.status} />
        </div>

        <div className={styles.statsGrid}>
          <article className={styles.statCard}>
            <p className={styles.statLabel}>Sinh viên đã duyệt</p>
            <p className={styles.statValue}>{readiness.counts.approved}</p>
            <p className={styles.statHint}>{readiness.counts.pending} đơn chờ duyệt</p>
          </article>
          <article className={styles.statCard}>
            <p className={styles.statLabel}>Đã điểm danh có mặt</p>
            <p className={styles.statValue}>{readiness.counts.present}</p>
            <p className={styles.statHint}>{readiness.counts.absent} vắng · {readiness.counts.unmarked} chưa điểm danh</p>
          </article>
          <article className={styles.statCard}>
            <p className={styles.statLabel}>Phiên QR đang mở</p>
            <p className={styles.statValue}>{readiness.counts.openSessions}</p>
            <p className={styles.statHint}>Tổng {sessions.length} phiên đã tạo</p>
          </article>
        </div>

        {readiness.counts.pending > 0 && (
          <p className="notice" role="status">
            Hoạt động còn {readiness.counts.pending} đơn đăng ký chờ duyệt.{" "}
            <Link className="text-link" href={`/ban-to-chuc/dang-ky?activity=${activity.id}`}>
              Xử lý ở mục Duyệt đăng ký →
            </Link>
          </p>
        )}
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>1. Phiên điểm danh QR</h2>
          <span className="pill">
            {canManageAttendance ? "Có thể mở/đóng phiên" : "Đã khóa thao tác QR"}
          </span>
        </div>

        <form action={openAction} className={styles.filterRow}>
          <div>
            <label htmlFor="qr-duration">Thời lượng hiệu lực (phút, 1–240)</label>
            <input
              id="qr-duration"
              name="durationMinutes"
              type="number"
              min={1}
              max={240}
              defaultValue={15}
              required
              disabled={!canManageAttendance || isDemoMode}
            />
          </div>
          <PendingButton
            idleLabel="Mở phiên QR mới"
            pendingLabel="Đang mở phiên…"
            disabled={!canManageAttendance || isDemoMode}
          />
        </form>

        <p className="form-note">
          Mở phiên mới sẽ tự động đóng mọi phiên QR đang mở trước đó của hoạt động này. Mã QR gốc chỉ hiển thị ngay
          sau khi mở phiên để bảo mật.
        </p>

        {openState.error && (
          <p className="notice" role="alert">
            {openState.error}
          </p>
        )}

        {activeOpenedSession && (
          <div className={styles.qrCard} role="status">
            <div className="section-heading" style={{ marginBottom: 0 }}>
              <h3>Mã QR điểm danh đang mở</h3>
              <span className="status status-open">
                Hết hạn lúc {formatDateTimeVi(activeOpenedSession.expiresAt)}
              </span>
            </div>

            <div className={styles.qrLayout}>
              <AttendanceQrCode
                value={activeQrPayload}
                label={`Mã QR điểm danh hoạt động ${activity.title}`}
              />
              <div style={{ flex: 1, minWidth: 240 }}>
                <label htmlFor="opened-qr-token">Mã token dự phòng (cho sinh viên nhập tay)</label>
                <div id="opened-qr-token" className={styles.tokenBox}>
                  {activeOpenedSession.qrToken}
                </div>
                <div className={styles.buttonRow}>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => void handleCopy(activeOpenedSession.qrToken, "token")}
                  >
                    {copiedTarget === "token" ? "Đã sao chép token" : "Sao chép token"}
                  </button>
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => void handleCopy(activeQrPayload, "payload")}
                  >
                    {copiedTarget === "payload" ? "Đã sao chép chuỗi QR" : "Sao chép chuỗi vqr1"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="table-scroll" style={{ marginTop: 18 }}>
          {sessions.length > 0 ? (
            <table>
              <caption className="sr-only">Danh sách phiên điểm danh QR của hoạt động</caption>
              <thead>
                <tr>
                  <th>Mở lúc</th>
                  <th>Hết hạn</th>
                  <th>Đóng lúc</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <CloseSessionRow
                    key={session.sessionId}
                    session={session}
                    activityId={activity.id}
                    isDemoMode={isDemoMode}
                  />
                ))}
              </tbody>
            </table>
          ) : (
            <p className="form-note">Chưa có phiên điểm danh QR nào được tạo cho hoạt động này.</p>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>2. Điểm danh thủ công &amp; nhật ký chỉnh sửa</h2>
          <span className="pill">{approvedRegistrations.length} sinh viên đã duyệt</span>
        </div>

        {approvedRegistrations.length > 0 ? (
          <>
            <div className={styles.filterRow}>
              <div className={styles.filterField}>
                <label htmlFor="filter-student">Lọc nhanh sinh viên</label>
                <input
                  id="filter-student"
                  type="search"
                  value={studentQuery}
                  onChange={(event) => setStudentQuery(event.target.value)}
                  placeholder="Tìm theo tên hoặc mã sinh viên…"
                />
              </div>
            </div>

            {filteredApproved.length > 0 ? (
              filteredApproved.map((reg) => (
                <ApprovedStudentRow
                  key={reg.id}
                  registration={reg}
                  activityId={activity.id}
                  canEditAttendance={canManageAttendance}
                  isDemoMode={isDemoMode}
                />
              ))
            ) : (
              <p className="form-note">Không có sinh viên đã duyệt khớp từ khóa tìm kiếm.</p>
            )}
          </>
        ) : (
          <div className="empty-state">
            <h3>Chưa có sinh viên được duyệt tham gia</h3>
            <p>
              {isDemoMode
                ? "Bản xem trước không hiển thị danh sách sinh viên thực tế."
                : "Hãy duyệt đơn đăng ký của sinh viên trước khi điểm danh thủ công."}
            </p>
            <Link href={`/ban-to-chuc/dang-ky?activity=${activity.id}`} className="button button-secondary">
              Đi tới Duyệt đăng ký
            </Link>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-heading">
          <h2>3. Chốt kết quả &amp; công bố số giờ tình nguyện</h2>
          <span className="pill">
            {activity.status === "completed"
              ? "Đã hoàn thành"
              : readiness.canFinalize
                ? "Đủ điều kiện chốt"
                : "Chưa đủ điều kiện"}
          </span>
        </div>

        <ul className={styles.checkList}>
          {readiness.checks.map((item) => (
            <li
              key={item.id}
              className={`${styles.checkItem} ${item.passed ? styles.checkPassed : styles.checkBlocked}`}
            >
              <div>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </div>
              <span className={item.passed ? "status status-open" : "status status-closed"}>
                {item.passed ? "Đạt" : "Chưa đạt"}
              </span>
            </li>
          ))}
        </ul>

        {readiness.blockingReasons.length > 0 && activity.status !== "completed" && (
          <div className="notice" role="status">
            <strong>Chưa thể chốt kết quả:</strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {readiness.blockingReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        {activity.status !== "completed" ? (
          <form action={finalizeAction}>
            {approvedRegistrations.some((reg) => reg.attendanceStatus === "present") && (
              <div className="table-scroll" style={{ marginTop: 16 }}>
                <table>
                  <caption className="sr-only">Điều chỉnh số giờ cho sinh viên có mặt trước khi chốt</caption>
                  <thead>
                    <tr>
                      <th>Sinh viên có mặt</th>
                      <th>Mã sinh viên</th>
                      <th>Giờ ghi nhận (để trống = {formatHoursVi(activity.expectedHours)} giờ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvedRegistrations
                      .filter((reg) => reg.attendanceStatus === "present")
                      .map((reg) => (
                        <tr key={reg.id}>
                          <td>{reg.studentName}</td>
                          <td>{reg.studentCode ?? "Không có"}</td>
                          <td>
                            <input
                              className={styles.hoursInput}
                              type="number"
                              name={`hours_${reg.id}`}
                              min={0}
                              max={100}
                              step="0.5"
                              placeholder={String(activity.expectedHours)}
                              aria-label={`Số giờ cho ${reg.studentName}`}
                              disabled={!readiness.canFinalize || isDemoMode}
                            />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="form-note">
              Sinh viên đã duyệt nhưng còn trạng thái <strong>Chưa điểm danh</strong> hoặc{" "}
              <strong>Vắng mặt</strong> sẽ tự động chốt là Vắng mặt (0 giờ) và nhận thông báo kết quả.
            </p>

            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                name="confirmFinalize"
                value="yes"
                required
                disabled={!readiness.canFinalize || isDemoMode}
              />
              <span>
                Tôi xác nhận đã rà soát điểm danh xong và muốn chốt kết quả hoạt động (sau khi chốt không thể sửa
                điểm danh).
              </span>
            </label>

            <PendingButton
              idleLabel="Chốt kết quả & công bố số giờ"
              pendingLabel="Đang chốt kết quả…"
              disabled={!readiness.canFinalize || isDemoMode}
            />

            {finalizeState.error && (
              <p className="notice" role="alert" style={{ marginTop: 12 }}>
                {finalizeState.error}
              </p>
            )}

            {finalizeState.success && finalizeState.result && (
              <div className={styles.successBanner} role="status">
                <strong>{finalizeState.success}</strong>
                <span>
                  Đã duyệt: {finalizeState.result.totalApproved} · Có mặt: {finalizeState.result.presentCount} · Vắng:{" "}
                  {finalizeState.result.absentCount} · Tổng giờ ghi nhận:{" "}
                  {formatHoursVi(finalizeState.result.totalRecordedHours)} giờ
                </span>
              </div>
            )}
          </form>
        ) : (
          <div className={styles.successBanner} role="status">
            <strong>Hoạt động đã được chốt kết quả</strong>
            <span>
              {activity.finalizedAt
                ? `Chốt lúc ${formatDateTimeVi(activity.finalizedAt)}. `
                : ""}
              Có mặt: {readiness.counts.present} · Vắng mặt: {readiness.counts.absent}.{" "}
              <Link className="text-link" href="/ban-to-chuc/bao-cao">
                Xem báo cáo &amp; xuất Excel →
              </Link>
            </span>
          </div>
        )}
      </section>
    </>
  );
}
