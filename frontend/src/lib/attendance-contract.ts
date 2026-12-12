import { activityDetailPath } from "./activity-query.ts";
import type { Activity } from "../types/domain";

export interface AttendanceSessionOpened {
  sessionId: string;
  activityId: string;
  qrToken: string;
  openedAt: string;
  expiresAt: string;
  isOpen: boolean;
}

export interface AttendanceSessionSummary {
  sessionId: string;
  activityId: string;
  openedAt: string;
  expiresAt: string;
  closedAt: string | null;
  isOpen: boolean;
}

export interface QrCheckInRequest {
  activityId: string;
  qrToken: string;
}

export interface QrCheckInResponse {
  registrationId: string;
  activityId: string;
  attendanceStatus: string;
  checkedInAt: string;
  alreadyCheckedIn: boolean;
  message: string;
}

export type ManualAttendanceStatus = "present" | "absent";

export interface ManualAttendanceRequest {
  status: ManualAttendanceStatus;
  reason: string;
}

export interface AttendanceAuditLog {
  id: string;
  registrationId: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
  changedByUserId: string;
  changedAt: string;
}

export interface StudentHoursOverride {
  registrationId: string;
  hours: number;
}

export interface FinalizeActivityRequest {
  studentHours: StudentHoursOverride[] | null;
}

export interface FinalizeActivityResponse {
  activityId: string;
  status: string;
  finalizedAt: string;
  totalApproved: number;
  presentCount: number;
  absentCount: number;
  totalRecordedHours: number;
}

export interface ActivityDetail extends Activity {
  isOwnerOrganization: boolean;
  organizationId?: string | null;
  businessStatus?: string | null;
  finalizedAt?: string | null;
}

export function attendanceSessionsPath(activityId: string): string {
  return `${activityDetailPath(activityId)}/attendance-sessions`;
}

export function closeAttendanceSessionPath(sessionId: string): string {
  activityDetailPath(sessionId);
  return `/api/v1/attendance-sessions/${sessionId}/close`;
}

export function checkInPath(): string {
  return "/api/v1/attendance/check-in";
}

export function manualAttendancePath(registrationId: string): string {
  activityDetailPath(registrationId);
  return `/api/v1/registrations/${registrationId}/attendance`;
}

export function attendanceAuditHistoryPath(registrationId: string): string {
  activityDetailPath(registrationId);
  return `/api/v1/registrations/${registrationId}/attendance-history`;
}

export function finalizeActivityPath(activityId: string): string {
  return `${activityDetailPath(activityId)}/finalize`;
}

export function myHistoryPath(): string {
  return "/api/v1/me/history";
}

export function myRegistrationsPath(): string {
  return "/api/v1/me/registrations";
}
