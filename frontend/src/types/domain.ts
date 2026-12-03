import type { Role } from "@/lib/foundation";

export interface SessionUser { id: string; fullName: string; role: Role; organizationName?: string }
export type ActivityStatus = "open" | "closed" | "completed";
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
}
export interface PagedResult<T> { items: T[]; page: number; pageSize: number; totalCount: number }
export interface ProblemDetails { title?: string; detail?: string; status?: number; traceId?: string }
