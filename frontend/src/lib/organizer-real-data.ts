import type { Activity } from "@/types/domain";

export function summarizeOrganizerActivities(activities: Activity[], pendingCounts: Record<string, number>, nowMs: number) {
  const active = activities.filter((a) => a.status === "open" || a.status === "closed");
  const upcoming = active.filter((a) => Date.parse(a.startsAt) > nowMs)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const finalize = active.filter((a) => Date.parse(a.startsAt) <= nowMs)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const pending = activities.flatMap((activity) => {
    const count = pendingCounts[activity.id] ?? 0;
    return count > 0 ? [{ activity, count }] : [];
  }).sort((a, b) => b.count - a.count);
  return {
    total: activities.length,
    approved: activities.reduce((sum, a) => sum + a.approvedCount, 0),
    expectedHours: activities.reduce((sum, a) => sum + a.expectedHours, 0),
    open: activities.filter((a) => a.status === "open").length,
    upcoming, pending, pendingTotal: pending.reduce((sum, item) => sum + item.count, 0), finalize,
  };
}

export function paginateRows<T>(rows: T[], page: number, pageSize: number) {
  const size = Math.max(1, Math.trunc(pageSize) || 10);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.max(1, Math.min(pages, Math.trunc(page) || 1));
  const from = rows.length ? (current - 1) * size + 1 : 0;
  const to = Math.min(rows.length, current * size);
  return { items: rows.slice(from ? from - 1 : 0, to), page: current, pages, from, to };
}
