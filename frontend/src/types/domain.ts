import type { Role } from "@/lib/foundation";

export interface SessionUser { id: string; fullName: string; role: Role; organizationId?: string | null; organizationName?: string | null; mustChangePassword?: boolean }
export type ActivityStatus = "draft" | "open" | "closed" | "completed" | "cancelled";
export interface Activity {
  id: string;
  title: string;
  description: string;
  category: string;
  organizationName: string;
  location: string;
  startsAt: string;
  endsAt: string;
  registrationDeadline: string;
  capacity: number;
  approvedCount: number;
  expectedHours: number;
  status: ActivityStatus;
  isOwnerOrganization?: boolean;
  coverImageUrl?: string | null;
  cancelReason?: string | null;
}
export interface Registration { id: string; activityId: string; activityTitle: string; studentId: string; studentName: string; studentCode: string | null; status: "pending" | "approved" | "rejected" | "cancelled"; decisionReason: string | null; attendanceStatus: "unmarked" | "present" | "absent"; checkedInAt: string | null; recordedHours: number | null; createdAt: string; updatedAt: string; certificateId?: string | null; certificateAnchorStatus?: string | null }
export interface HistorySummary { totalConfirmedHours: number; completedActivitiesCount: number; items: { registrationId: string; activityId: string; activityTitle: string; category: string; startsAt: string; endsAt: string; attendanceStatus: string; recordedHours: number; expectedHours?: number; certificateId?: string | null; certificateAnchorStatus?: string | null }[] }
export interface MyProfile extends SessionUser { email: string; studentCode: string | null; className: string | null; faculty: string | null; phoneNumber: string | null }
export interface PagedResult<T> { items: T[]; page: number; pageSize: number; totalCount: number }
export interface ProblemDetails { title?: string; detail?: string; status?: number; traceId?: string }
