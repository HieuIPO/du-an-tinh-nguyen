import { matchesText } from "./foundation.ts";

export function filterAndSortActivities<T extends { title: string; description: string; location: string; category: string; startsAt: string }>(items: readonly T[], query: string, category: string, sort: string): T[] {
  const q = query.trim().slice(0, 100);
  const filtered = items.filter(a => matchesText(`${a.title} ${a.description} ${a.location}`, q) && (!category || a.category === category));
  return [...filtered].sort((a, b) => sort === "soonest" ? Date.parse(a.startsAt) - Date.parse(b.startsAt) : Date.parse(b.startsAt) - Date.parse(a.startsAt));
}
export function filterSampleRows<T extends { activityId: string; status: string; name: string; code?: string; className?: string }>(rows: readonly T[], activityId: string, status: string, search: string): T[] {
  return rows.filter(row => row.activityId === activityId && (status === "all" || row.status === status) && matchesText(`${row.name} ${row.code ?? ""} ${row.className ?? ""}`, search.trim().slice(0, 100)));
}
export function participationPercent(count: number, capacity: number): number {
  return capacity > 0 ? Math.max(0, Math.min(100, Math.round((count / capacity) * 100))) : 0;
}
export function timeLabel(value: string): string {
  return new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
}
export function dateLabel(value: string): string {
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
}
