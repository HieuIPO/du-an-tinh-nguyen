"use server";

import { revalidatePath } from "next/cache";
import {
  attendanceAuditHistoryPath,
  attendanceSessionsPath,
  closeAttendanceSessionPath,
  finalizeActivityPath,
  manualAttendancePath,
  type AttendanceAuditLog,
  type AttendanceSessionOpened,
  type AttendanceSessionSummary,
  type FinalizeActivityResponse,
} from "@/lib/attendance-contract";
import {
  isValidGuid,
  parseDurationMinutes,
  validateFinalizeOverrides,
  validateManualAttendanceInput,
} from "@/lib/attendance-rules";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { assertRequestOrigin } from "@/lib/server/origin";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { registrationListPath } from "@/lib/workflow-path";
import type { Registration } from "@/types/domain";

export interface OpenSessionState {
  error: string;
  success: string;
  session: AttendanceSessionOpened | null;
}

export interface CloseSessionState {
  error: string;
  success: string;
  closedSessionId: string;
}

export interface ManualAttendanceState {
  error: string;
  success: string;
  updatedAt: string;
}

export interface AuditHistoryState {
  error: string;
  logs: AttendanceAuditLog[];
}

export interface FinalizeActivityState {
  error: string;
  success: string;
  result: FinalizeActivityResponse | null;
}

const demoBlockedMessage = "Bản mẫu không ghi dữ liệu.";

function extractBackendError(error: unknown, fallback: string): string {
  if (error instanceof BackendError) {
    if (error.status === 401) {
      return "Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang hoặc đăng nhập lại.";
    }
    if ([400, 403, 404, 409, 422].includes(error.status)) {
      return error.message;
    }
  }
  return fallback;
}

function revalidateAttendancePaths() {
  revalidatePath("/ban-to-chuc/diem-danh");
  revalidatePath("/ban-to-chuc/hoat-dong");
  revalidatePath("/ban-to-chuc/dang-ky");
  revalidatePath("/sinh-vien/diem-danh");
  revalidatePath("/sinh-vien/lich-su");
  revalidatePath("/sinh-vien/dang-ky");
}

export async function openQrSessionAction(
  activityId: string,
  _previous: OpenSessionState,
  formData: FormData,
): Promise<OpenSessionState> {
  void _previous;
  if (isDemoMode()) {
    return { error: demoBlockedMessage, success: "", session: null };
  }

  await assertRequestOrigin();
  await requireRole("organizer");

  if (!isValidGuid(activityId)) {
    return { error: "Mã hoạt động không hợp lệ.", success: "", session: null };
  }

  const durationMinutes = parseDurationMinutes(formData.get("durationMinutes"));
  if (durationMinutes === null) {
    return { error: "Thời lượng phiên QR phải là số nguyên từ 1 đến 240 phút.", success: "", session: null };
  }

  try {
    const token = (await getAccessToken()) ?? "";
    const session = await fetchBackendJson<AttendanceSessionOpened>(
      attendanceSessionsPath(activityId),
      token,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationMinutes }),
      },
    );

    revalidateAttendancePaths();
    return { error: "", success: "Đã mở phiên điểm danh QR mới.", session };
  } catch (error) {
    return {
      error: extractBackendError(error, "Không thể mở phiên QR lúc này. Vui lòng thử lại."),
      success: "",
      session: null,
    };
  }
}

export async function closeQrSessionAction(
  sessionId: string,
  activityId: string,
  _previous: CloseSessionState,
): Promise<CloseSessionState> {
  void _previous;
  if (isDemoMode()) {
    return { error: demoBlockedMessage, success: "", closedSessionId: "" };
  }

  await assertRequestOrigin();
  await requireRole("organizer");

  if (!isValidGuid(sessionId) || !isValidGuid(activityId)) {
    return { error: "Mã phiên QR hoặc hoạt động không hợp lệ.", success: "", closedSessionId: "" };
  }

  try {
    const token = (await getAccessToken()) ?? "";
    await fetchBackendJson<AttendanceSessionSummary>(closeAttendanceSessionPath(sessionId), token, {
      method: "POST",
    });

    revalidateAttendancePaths();
    return { error: "", success: "Đã đóng phiên QR.", closedSessionId: sessionId };
  } catch (error) {
    return {
      error: extractBackendError(error, "Không thể đóng phiên QR lúc này."),
      success: "",
      closedSessionId: "",
    };
  }
}

export async function setManualAttendanceAction(
  registrationId: string,
  activityId: string,
  _previous: ManualAttendanceState,
  formData: FormData,
): Promise<ManualAttendanceState> {
  void _previous;
  if (isDemoMode()) {
    return { error: demoBlockedMessage, success: "", updatedAt: "" };
  }

  await assertRequestOrigin();
  await requireRole("organizer");

  if (!isValidGuid(registrationId) || !isValidGuid(activityId)) {
    return { error: "Mã đơn đăng ký hoặc hoạt động không hợp lệ.", success: "", updatedAt: "" };
  }

  const validated = validateManualAttendanceInput(formData.get("status"), formData.get("reason"));
  if (!validated.ok) {
    return { error: validated.error, success: "", updatedAt: "" };
  }

  try {
    const token = (await getAccessToken()) ?? "";
    const updated = await fetchBackendJson<Registration>(manualAttendancePath(registrationId), token, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: validated.status,
        reason: validated.reason,
      }),
    });

    revalidateAttendancePaths();
    return {
      error: "",
      success: "Đã lưu điểm danh thủ công và ghi nhật ký chỉnh sửa.",
      updatedAt: updated.updatedAt,
    };
  } catch (error) {
    return {
      error: extractBackendError(error, "Không thể cập nhật điểm danh thủ công lúc này."),
      success: "",
      updatedAt: "",
    };
  }
}

export async function loadAttendanceAuditHistoryAction(registrationId: string): Promise<AuditHistoryState> {
  if (isDemoMode()) {
    return { error: "", logs: [] };
  }

  await assertRequestOrigin();
  await requireRole("organizer");

  if (!isValidGuid(registrationId)) {
    return { error: "Mã đơn đăng ký không hợp lệ.", logs: [] };
  }

  try {
    const token = (await getAccessToken()) ?? "";
    const logs = await fetchBackendJson<AttendanceAuditLog[]>(
      attendanceAuditHistoryPath(registrationId),
      token,
    );
    return { error: "", logs };
  } catch (error) {
    return {
      error: extractBackendError(error, "Không thể tải nhật ký chỉnh sửa điểm danh."),
      logs: [],
    };
  }
}

export async function finalizeActivityAction(
  activityId: string,
  _previous: FinalizeActivityState,
  formData: FormData,
): Promise<FinalizeActivityState> {
  void _previous;
  if (isDemoMode()) {
    return { error: demoBlockedMessage, success: "", result: null };
  }

  await assertRequestOrigin();
  await requireRole("organizer");

  if (!isValidGuid(activityId)) {
    return { error: "Mã hoạt động không hợp lệ.", success: "", result: null };
  }

  if (formData.get("confirmFinalize") !== "yes") {
    return {
      error: "Vui lòng đánh dấu xác nhận trước khi chốt kết quả hoạt động.",
      success: "",
      result: null,
    };
  }

  const rawEntries: { registrationId: string; hoursRaw: string }[] = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("hours_")) continue;
    if (typeof value !== "string") {
      return { error: "Giá trị điều chỉnh giờ không hợp lệ.", success: "", result: null };
    }
    rawEntries.push({
      registrationId: key.slice("hours_".length),
      hoursRaw: value,
    });
  }

  try {
    const token = (await getAccessToken()) ?? "";
    const registrations = await fetchBackendJson<Registration[]>(registrationListPath(activityId), token);
    const approved = registrations.filter((reg) => reg.status === "approved");
    const validatedOverrides = validateFinalizeOverrides(rawEntries, approved);
    if (!validatedOverrides.ok) {
      return { error: validatedOverrides.error, success: "", result: null };
    }

    const result = await fetchBackendJson<FinalizeActivityResponse>(finalizeActivityPath(activityId), token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentHours: validatedOverrides.studentHours,
      }),
    });

    revalidateAttendancePaths();
    revalidatePath("/ban-to-chuc/bao-cao");
    return {
      error: "",
      success: "Đã chốt kết quả hoạt động và công bố số giờ tình nguyện.",
      result,
    };
  } catch (error) {
    return {
      error: extractBackendError(error, "Không thể chốt kết quả hoạt động lúc này."),
      success: "",
      result: null,
    };
  }
}
