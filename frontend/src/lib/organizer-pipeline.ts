import type { Activity } from "../types/domain";

export function filterApprovalEligibleActivities<T extends Pick<Activity, "id" | "status">>(
  items: ReadonlyArray<T>,
  includeClosed = false,
): T[] {
  return items.filter((item) =>
    includeClosed
      ? item.status === "open" || item.status === "closed"
      : item.status === "open",
  );
}

export function filterAttendanceReadyActivities<
  T extends Pick<Activity, "id" | "status" | "startsAt" | "capacity" | "approvedCount">,
>(items: ReadonlyArray<T>, nowMs: number, includeCompleted = false): T[] {
  return items.filter((item) => {
    if (item.status === "draft" || item.status === "cancelled") {
      return false;
    }
    if (item.status === "completed") {
      return includeCompleted;
    }
    const isApprovedFull = item.approvedCount > 0 && item.approvedCount >= item.capacity;
    const startsMs = Date.parse(item.startsAt);
    const hasStarted = Number.isFinite(startsMs) && startsMs <= nowMs;
    return isApprovedFull || hasStarted;
  });
}

export function filterReportEligibleActivities<T extends Pick<Activity, "id" | "status">>(
  items: ReadonlyArray<T>,
): T[] {
  return items.filter((item) => item.status === "completed");
}

export function filterFeedbackEligibleActivities<
  T extends Pick<Activity, "id" | "status" | "startsAt">,
>(items: ReadonlyArray<T>, nowMs: number): T[] {
  return items.filter((item) => {
    if (item.status === "completed") {
      return true;
    }
    if (item.status === "open" || item.status === "closed") {
      const startsMs = Date.parse(item.startsAt);
      return Number.isFinite(startsMs) && startsMs <= nowMs;
    }
    return false;
  });
}

export function isActivityOverdueWithPending(
  activity: Pick<Activity, "startsAt" | "status">,
  pendingCount: number,
  nowMs: number,
): boolean {
  if (pendingCount <= 0) return false;
  if (activity.status !== "open" && activity.status !== "closed") return false;
  const startsMs = Date.parse(activity.startsAt);
  return Number.isFinite(startsMs) && startsMs <= nowMs;
}

export function computeAutoSelectPendingCodes(
  rows: ReadonlyArray<{ code: string; status: string; createdAtMs: number }>,
  capacity: number,
  approvedCount: number,
): string[] {
  const remaining = Math.max(0, capacity - approvedCount);
  if (remaining === 0) return [];
  return [...rows]
    .filter((row) => row.status === "pending")
    .sort((a, b) => a.createdAtMs - b.createdAtMs)
    .slice(0, remaining)
    .map((row) => row.code);
}
