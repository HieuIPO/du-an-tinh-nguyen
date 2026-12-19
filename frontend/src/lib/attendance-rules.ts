import type { Activity, Registration } from "../types/domain";
import type {
  AttendanceSessionSummary,
  ManualAttendanceStatus,
  StudentHoursOverride,
} from "./attendance-contract.ts";

const GUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ZERO_GUID = "00000000-0000-0000-0000-000000000000";
const TOKEN_REGEX = /^(?:\d{6}|[A-Za-z0-9\-_+=/.]{16,512})$/;
const QR_PAYLOAD_PREFIX = "vqr1:";

export function isValidGuid(value: string): boolean {
  return GUID_REGEX.test(value) && value.toLowerCase() !== ZERO_GUID;
}

export function parseDurationMinutes(value: FormDataEntryValue | string | number | null | undefined): number | null {
  if (value === null || value === undefined) return 15;
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value >= 1 && value <= 240 ? value : null;
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return 15;
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 240 ? parsed : null;
}

export function encodeQrSessionPayload(activityId: string, qrToken: string): string {
  const cleanActivityId = activityId.trim();
  const cleanToken = qrToken.trim();
  if (!isValidGuid(cleanActivityId)) {
    throw new Error("Mã hoạt động không hợp lệ.");
  }
  if (!TOKEN_REGEX.test(cleanToken)) {
    throw new Error("Mã QR không hợp lệ.");
  }
  return `${QR_PAYLOAD_PREFIX}${cleanActivityId}:${cleanToken}`;
}

export type ParsedQrInput =
  | { ok: true; activityId: string; qrToken: string; source: "payload" | "raw" }
  | { ok: false; error: string };

export function parseQrCheckInInput(rawInput: string, fallbackActivityId = ""): ParsedQrInput {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: "Vui lòng nhập hoặc quét mã QR điểm danh." };
  }
  if (trimmed.length > 1024) {
    return { ok: false, error: "Dữ liệu mã QR vượt quá độ dài cho phép." };
  }

  if (trimmed.startsWith(QR_PAYLOAD_PREFIX)) {
    const rest = trimmed.slice(QR_PAYLOAD_PREFIX.length);
    const separator = rest.indexOf(":");
    if (separator <= 0) {
      return { ok: false, error: "Mã QR điểm danh không đúng cấu trúc." };
    }
    const activityId = rest.slice(0, separator).trim();
    const qrToken = rest.slice(separator + 1).trim();
    if (!isValidGuid(activityId) || !TOKEN_REGEX.test(qrToken)) {
      return { ok: false, error: "Mã QR điểm danh không hợp lệ." };
    }
    return { ok: true, activityId, qrToken, source: "payload" };
  }

  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const activityId = typeof parsed.activityId === "string" ? parsed.activityId.trim() : "";
      const qrToken = typeof parsed.qrToken === "string" ? parsed.qrToken.trim() : "";
      if (!isValidGuid(activityId) || !TOKEN_REGEX.test(qrToken)) {
        return { ok: false, error: "Nội dung QR JSON không hợp lệ." };
      }
      return { ok: true, activityId, qrToken, source: "payload" };
    } catch {
      return { ok: false, error: "Nội dung QR không phải định dạng hợp lệ." };
    }
  }

  if (/^https?:\/\//i.test(trimmed) || /\s/.test(trimmed)) {
    return { ok: false, error: "Mã QR không đúng định dạng token điểm danh." };
  }

  if (!TOKEN_REGEX.test(trimmed)) {
    return { ok: false, error: "Mã điểm danh phải gồm 6 chữ số hoặc mã QR hợp lệ (không chứa khoảng trắng)." };
  }

  const cleanActivityId = fallbackActivityId.trim();
  if (!isValidGuid(cleanActivityId)) {
    return { ok: false, error: "Vui lòng chọn hoạt động đã được duyệt trước khi điểm danh." };
  }

  return { ok: true, activityId: cleanActivityId, qrToken: trimmed, source: "raw" };
}

export type ManualAttendanceValidation =
  | { ok: true; status: ManualAttendanceStatus; reason: string }
  | { ok: false; error: string };

export function validateManualAttendanceInput(status: unknown, reason: unknown): ManualAttendanceValidation {
  if (typeof status !== "string") {
    return { ok: false, error: "Trạng thái điểm danh không hợp lệ." };
  }
  const normalized = status.trim().toLowerCase();
  if (normalized !== "present" && normalized !== "absent") {
    return { ok: false, error: "Điểm danh thủ công chỉ nhận Có mặt hoặc Vắng mặt." };
  }
  if (typeof reason !== "string") {
    return { ok: false, error: "Vui lòng nhập lý do chỉnh sửa điểm danh." };
  }
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3 || trimmedReason.length > 500) {
    return { ok: false, error: "Lý do điểm danh thủ công phải từ 3 đến 500 ký tự." };
  }
  return { ok: true, status: normalized, reason: trimmedReason };
}

export type OverrideValidationResult =
  | { ok: true; studentHours: StudentHoursOverride[] | null }
  | { ok: false; error: string };

export function validateFinalizeOverrides(
  entries: ReadonlyArray<{ registrationId: string; hoursRaw: string }>,
  approvedRegistrations: ReadonlyArray<Pick<Registration, "id" | "attendanceStatus">>,
): OverrideValidationResult {
  const regMap = new Map(approvedRegistrations.map((reg) => [reg.id, reg]));
  const seen = new Set<string>();
  const overrides: StudentHoursOverride[] = [];

  for (const entry of entries) {
    const raw = entry.hoursRaw.trim();
    if (!raw) continue;

    if (!isValidGuid(entry.registrationId)) {
      return { ok: false, error: "Mã đơn đăng ký điều chỉnh giờ không hợp lệ." };
    }
    if (seen.has(entry.registrationId)) {
      return { ok: false, error: "Mỗi sinh viên chỉ được xuất hiện một lần khi điều chỉnh giờ." };
    }
    seen.add(entry.registrationId);

    const target = regMap.get(entry.registrationId);
    if (!target || target.attendanceStatus !== "present") {
      return { ok: false, error: "Chỉ được điều chỉnh số giờ cho sinh viên đã được duyệt và có mặt." };
    }

    const normalizedRaw = raw.replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(normalizedRaw)) {
      return { ok: false, error: "Số giờ điều chỉnh phải là số hợp lệ từ 0 đến 100 (tối đa 2 chữ số thập phân)." };
    }

    const hours = Number(normalizedRaw);
    if (!Number.isFinite(hours) || hours < 0 || hours > 100) {
      return { ok: false, error: "Số giờ tình nguyện phải nằm trong khoảng 0 đến 100." };
    }

    overrides.push({ registrationId: entry.registrationId, hours });
  }

  return { ok: true, studentHours: overrides.length > 0 ? overrides : null };
}

export interface FinalizationCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface FinalizationReadiness {
  canFinalize: boolean;
  blockingReasons: string[];
  checks: FinalizationCheckItem[];
  counts: {
    approved: number;
    pending: number;
    present: number;
    absent: number;
    unmarked: number;
    openSessions: number;
  };
}

export function evaluateFinalizationReadiness(input: {
  activity: Pick<Activity, "status" | "startsAt">;
  sessions: ReadonlyArray<Pick<AttendanceSessionSummary, "isOpen">>;
  registrations: ReadonlyArray<Pick<Registration, "status" | "attendanceStatus">>;
  nowMs: number;
}): FinalizationReadiness {
  const approvedRegs = input.registrations.filter((r) => r.status === "approved");
  const pendingCount = input.registrations.filter((r) => r.status === "pending").length;
  const presentCount = approvedRegs.filter((r) => r.attendanceStatus === "present").length;
  const absentCount = approvedRegs.filter((r) => r.attendanceStatus === "absent").length;
  const unmarkedCount = approvedRegs.filter((r) => r.attendanceStatus === "unmarked").length;
  const openSessionsCount = input.sessions.filter((s) => s.isOpen).length;

  const isCompleted = input.activity.status === "completed";
  const isEligibleStatus = input.activity.status === "open" || input.activity.status === "closed";
  const startsAtMs = Date.parse(input.activity.startsAt);
  const hasStarted = Number.isFinite(startsAtMs) && input.nowMs >= startsAtMs;
  const hasClosedSession = input.sessions.some((s) => !s.isOpen);
  const hasConductedAttendance = hasClosedSession || presentCount > 0 || absentCount > 0;
  const hasStartedOrAttended = hasStarted || hasConductedAttendance;
  const noOpenSessions = openSessionsCount === 0;
  const noPendingRegistrations = pendingCount === 0;

  const blockingReasons: string[] = [];
  if (isCompleted) {
    blockingReasons.push("Hoạt động đã chốt kết quả trước đó.");
  } else if (!isEligibleStatus) {
    blockingReasons.push("Chỉ có thể chốt kết quả cho hoạt động đang mở hoặc đã đóng đăng ký.");
  }

  if (!isCompleted && !hasStartedOrAttended) {
    blockingReasons.push("Hoạt động chưa đến thời gian bắt đầu và chưa hoàn thành điểm danh.");
  }
  if (!isCompleted && !noOpenSessions) {
    blockingReasons.push(`Còn ${openSessionsCount} phiên QR đang mở. Hãy đóng phiên QR trước khi chốt.`);
  }
  if (!isCompleted && !noPendingRegistrations) {
    blockingReasons.push(`Còn ${pendingCount} đơn đăng ký đang chờ duyệt. Hãy xử lý hết trước khi chốt.`);
  }

  const checks: FinalizationCheckItem[] = [
    {
      id: "status",
      label: "Trạng thái hoạt động",
      passed: isEligibleStatus || isCompleted,
      detail: isCompleted
        ? "Đã chốt kết quả"
        : isEligibleStatus
          ? "Sẵn sàng chốt kết quả"
          : "Không hợp lệ (bản nháp hoặc đã hủy)",
    },
    {
      id: "started",
      label: "Thời gian / Điểm danh",
      passed: hasStartedOrAttended,
      detail: hasStarted
        ? "Hoạt động đã bắt đầu"
        : hasConductedAttendance
          ? "Đã thực hiện điểm danh"
          : "Chưa tới giờ bắt đầu và chưa có phiên điểm danh đã đóng",
    },
    {
      id: "sessions",
      label: "Phiên điểm danh QR",
      passed: noOpenSessions,
      detail: noOpenSessions ? "Không còn phiên QR đang mở" : `Còn ${openSessionsCount} phiên đang mở`,
    },
    {
      id: "pending",
      label: "Đơn đăng ký chờ duyệt",
      passed: noPendingRegistrations,
      detail: noPendingRegistrations ? "Đã xử lý toàn bộ đơn chờ duyệt" : `Còn ${pendingCount} đơn chờ duyệt`,
    },
  ];

  return {
    canFinalize: blockingReasons.length === 0,
    blockingReasons,
    checks,
    counts: {
      approved: approvedRegs.length,
      pending: pendingCount,
      present: presentCount,
      absent: absentCount,
      unmarked: unmarkedCount,
      openSessions: openSessionsCount,
    },
  };
}

export function attendanceStatusLabel(status: string): string {
  switch (status) {
    case "present":
      return "Có mặt";
    case "absent":
      return "Vắng mặt";
    case "unmarked":
      return "Chưa điểm danh";
    default:
      return "Chưa xác định";
  }
}

export function attendanceStatusClass(status: string): string {
  switch (status) {
    case "present":
      return "status status-open";
    case "absent":
      return "status status-cancelled";
    case "unmarked":
      return "status status-closed";
    default:
      return "status status-draft";
  }
}

export function formatQrCameraError(errorName?: string): string {
  switch (errorName) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Bạn đã từ chối quyền camera. Hãy cấp quyền trong trình duyệt hoặc nhập mã QR thủ công.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "Không tìm thấy camera trên thiết bị này. Vui lòng nhập mã QR thủ công bên dưới.";
    case "NotReadableError":
    case "TrackStartError":
      return "Camera đang được ứng dụng khác sử dụng hoặc không thể truy cập.";
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "Camera không hỗ trợ cấu hình quét QR. Hãy nhập mã QR thủ công bên dưới.";
    default:
      return "Không thể mở camera để quét QR. Vui lòng nhập mã QR thủ công bên dưới.";
  }
}

export function formatDateTimeVi(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Không rõ thời gian";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(parsed);
}

export const ORGANIZER_SELECTOR_PAGE_SIZE = 20;

export interface ActivitySelectorQuery {
  selectedActivity: string;
  activityPage: number;
  activitySearch: string;
}

export function parseActivitySelectorQuery(params: {
  activity?: unknown;
  activityPage?: unknown;
  activitySearch?: unknown;
}): ActivitySelectorQuery {
  const selectedActivity = typeof params.activity === "string" ? params.activity.trim().slice(0, 100) : "";
  const rawPage = typeof params.activityPage === "string" ? params.activityPage.trim() : "";
  const parsedPage = /^[1-9]\d{0,4}$/.test(rawPage) ? Number(rawPage) : 1;
  const activityPage = Number.isSafeInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 100_000 ? parsedPage : 1;
  const activitySearch = typeof params.activitySearch === "string" ? params.activitySearch.trim().slice(0, 100) : "";

  return { selectedActivity, activityPage, activitySearch };
}

export function buildOrganizerAttendanceHref(params: {
  activity?: string;
  activityPage?: number;
  activitySearch?: string;
}): string {
  const query = new URLSearchParams();
  const cleanActivity = params.activity?.trim() ?? "";
  const cleanSearch = params.activitySearch?.trim().slice(0, 100) ?? "";
  const page = params.activityPage;

  if (cleanActivity) query.set("activity", cleanActivity);
  if (typeof page === "number" && Number.isSafeInteger(page) && page > 1) {
    query.set("activityPage", String(Math.min(page, 100_000)));
  }
  if (cleanSearch) query.set("activitySearch", cleanSearch);

  const qs = query.toString();
  return qs ? `/ban-to-chuc/diem-danh?${qs}` : "/ban-to-chuc/diem-danh";
}

export function mergeSelectedActivityOption<T extends Pick<Activity, "id">>(
  items: ReadonlyArray<T>,
  selectedActivity: T | null,
): T[] {
  if (!selectedActivity) return [...items];
  if (items.some((item) => item.id === selectedActivity.id)) return [...items];
  return [selectedActivity, ...items];
}

export function formatHoursVi(hours: number): string {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(hours);
}

export function filterAttendanceEligibleActivities<
  T extends Pick<Activity, "id" | "status" | "startsAt">,
>(items: ReadonlyArray<T>, nowMs: number, includeCompleted = false): T[] {
  return items.filter((item) => {
    if (item.status === "draft" || item.status === "cancelled") {
      return false;
    }
    if (item.status === "completed") {
      return includeCompleted;
    }
    const startsMs = Date.parse(item.startsAt);
    return Number.isFinite(startsMs) && startsMs <= nowMs;
  });
}
