import { activityDetailPath } from "./activity-query.ts";
import type { Activity, Registration } from "../types/domain";

const registrationLabels: Record<Registration["status"], string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
  cancelled: "Đã hủy",
};

export function registrationStatusLabel(status: Registration["status"]): string {
  return registrationLabels[status] ?? "Không rõ trạng thái";
}

export type ActivityRegistrationUiState =
  | { kind: "demo"; message: string }
  | {
      kind: "registered";
      status: "pending" | "approved" | "rejected";
      statusLabel: string;
      message: string;
      decisionReason: string | null;
    }
  | { kind: "can_register"; isReapply: boolean; submitLabel: "Đăng ký tham gia" | "Đăng ký lại" }
  | { kind: "unavailable"; message: string };

const registeredMessages: Record<"pending" | "approved" | "rejected", string> = {
  pending: "Đơn đăng ký của bạn đang chờ Ban tổ chức xét duyệt.",
  approved: "Bạn đã được Ban tổ chức duyệt tham gia hoạt động này.",
  rejected: "Đơn đăng ký trước đó đã bị Ban tổ chức từ chối nên không thể đăng ký lại.",
};

export function evaluateActivityRegistrationState(input: {
  activity: Pick<Activity, "status" | "registrationDeadline" | "approvedCount" | "capacity">;
  registration: Pick<Registration, "status" | "decisionReason"> | null | undefined;
  isDemo: boolean;
  nowMs: number;
}): ActivityRegistrationUiState {
  if (input.isDemo) {
    return {
      kind: "demo",
      message: "Đăng ký đang tắt trong bản xem trước; chưa có dữ liệu nào được gửi.",
    };
  }

  const reg = input.registration;
  if (reg && (reg.status === "pending" || reg.status === "approved" || reg.status === "rejected")) {
    const trimmedReason = typeof reg.decisionReason === "string" ? reg.decisionReason.trim() : "";
    return {
      kind: "registered",
      status: reg.status,
      statusLabel: registrationStatusLabel(reg.status),
      message: registeredMessages[reg.status],
      decisionReason: trimmedReason || null,
    };
  }

  if (input.activity.status !== "open") {
    return {
      kind: "unavailable",
      message:
        input.activity.status === "cancelled"
          ? "Hoạt động này đã bị Ban tổ chức hủy nên không còn mở đăng ký."
          : "Hoạt động hiện không nhận đăng ký.",
    };
  }

  const deadlineMs = Date.parse(input.activity.registrationDeadline);
  if (Number.isFinite(deadlineMs) && input.nowMs > deadlineMs) {
    return { kind: "unavailable", message: "Đã hết hạn đăng ký hoạt động này." };
  }

  if (input.activity.approvedCount >= input.activity.capacity) {
    return { kind: "unavailable", message: "Hoạt động đã đủ số lượng sinh viên." };
  }

  const isReapply = reg?.status === "cancelled";
  return {
    kind: "can_register",
    isReapply,
    submitLabel: isReapply ? "Đăng ký lại" : "Đăng ký tham gia",
  };
}

export function registrationListPath(activityId: string): string {
  return `${activityDetailPath(activityId)}/registrations`;
}

export function registrationStatusPath(registrationId: string): string {
  activityDetailPath(registrationId);
  return `/api/v1/registrations/${registrationId}/status`;
}
