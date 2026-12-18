import "server-only";
import { activities as sample } from "@/data/mock";
import { matchesText, type Role } from "@/lib/foundation";
import { activityDetailPath, activityListPath, type ActivityListFilters } from "@/lib/activity-query";
import { fetchBackendJson } from "@/lib/server/api-client";
import { attachCover, attachCovers } from "@/lib/server/cover-storage";
import { attachCancelReason, attachCancelReasons } from "@/lib/server/activity-meta-storage";
import { isDemoMode, requireRole, getAccessToken } from "@/lib/server/session";
import type { Activity, PagedResult, Registration } from "@/types/domain";

export async function listActivities(role: Role, filters: ActivityListFilters): Promise<PagedResult<Activity>> {
  const user = await requireRole(role);
  if (isDemoMode()) {
    const items = sample.filter(a =>
      (role !== "organizer" || a.organizationName === user.organizationName) &&
      (!filters.category || a.category === filters.category) &&
      (!filters.search || matchesText(`${a.title} ${a.description} ${a.location}`, filters.search)));
    return { items, page: 1, pageSize: items.length, totalCount: items.length };
  }
  const result = await fetchBackendJson<PagedResult<Activity>>(activityListPath(filters, role), (await getAccessToken()) ?? "");
  const withCovers = await attachCovers(result.items);
  return { ...result, items: await attachCancelReasons(withCovers) };
}

export async function activityById(id: string, role: Role = "student"): Promise<Activity | null> {
  await requireRole(role);
  if (isDemoMode()) return sample.find(a => a.id === id) ?? null;
  const activity = await fetchBackendJson<Activity>(activityDetailPath(id), (await getAccessToken()) ?? "");
  return attachCancelReason(await attachCover(activity));
}

export async function loadStudentActivityDetail(id: string): Promise<{
  activity: Activity | null;
  registration: Registration | null;
  serverNowMs: number;
}> {
  await requireRole("student");
  const serverNowMs = Date.now();
  if (isDemoMode()) {
    return { activity: sample.find(a => a.id === id) ?? null, registration: null, serverNowMs };
  }
  const token = (await getAccessToken()) ?? "";
  const [activity, registrations] = await Promise.all([
    fetchBackendJson<Activity>(activityDetailPath(id), token),
    fetchBackendJson<Registration[]>("/api/v1/me/registrations", token),
  ]);
  const targetId = id.toLowerCase();
  const registration = registrations.find(r => r.activityId.toLowerCase() === targetId) ?? null;
  return { activity: await attachCancelReason(await attachCover(activity)), registration, serverNowMs };
}
