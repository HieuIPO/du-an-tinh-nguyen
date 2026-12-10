import type { Role } from "./foundation";

export interface ActivityListFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: string;
  status?: string;
}

function boundedInt(value: number | undefined, fallback: number, maximum: number): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? Math.min(value, maximum) : fallback;
}

export function activityListPath(filters: ActivityListFilters, role: Role): string {
  const query = new URLSearchParams({
    page: String(boundedInt(filters.page, 1, 100_000)),
    pageSize: String(boundedInt(filters.pageSize, 12, 50)),
  });
  if (filters.search?.trim()) query.set("search", filters.search.trim().slice(0, 100));
  if (filters.category?.trim()) query.set("category", filters.category.trim().slice(0, 100));
  if (filters.status?.trim()) query.set("status", filters.status.trim().slice(0, 30));
  if (role === "organizer") query.set("mineOnly", "true");
  return `/api/v1/activities?${query}`;
}

export function activityDetailPath(id: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Mã hoạt động không hợp lệ.");
  }
  return `/api/v1/activities/${id}`;
}
