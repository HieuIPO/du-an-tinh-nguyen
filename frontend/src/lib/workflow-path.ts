import { activityDetailPath } from "./activity-query.ts";
import type { Registration } from "../types/domain";

const registrationLabels: Record<Registration["status"], string> = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
  cancelled: "Đã hủy",
};

export function registrationStatusLabel(status: Registration["status"]): string {
  return registrationLabels[status] ?? "Không rõ trạng thái";
}

export function registrationListPath(activityId: string): string {
  return `${activityDetailPath(activityId)}/registrations`;
}

export function registrationStatusPath(registrationId: string): string {
  activityDetailPath(registrationId);
  return `/api/v1/registrations/${registrationId}/status`;
}
