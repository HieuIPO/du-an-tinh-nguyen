import { activityDetailPath } from "./activity-query.ts";

export function notificationListPath(page: number): string {
  const bounded = Number.isSafeInteger(page) && page > 0 ? Math.min(page, 100_000) : 1;
  return `/api/v1/me/notifications?page=${bounded}&pageSize=20`;
}

export function notificationReadPath(id: string): string {
  activityDetailPath(id);
  return `/api/v1/me/notifications/${id}/read`;
}
