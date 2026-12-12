"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { activityDetailPath } from "@/lib/activity-query";
import { activityStatusPath, allowedActivityTransitions, parseActivityInput } from "@/lib/activity-input";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { saveCoverImage, validateCoverFile } from "@/lib/server/cover-storage";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { assertRequestOrigin } from "@/lib/server/origin";
import type { Activity, ActivityStatus } from "@/types/domain";

export interface ActivityActionResult { error: string; success: string }
function fail(error: unknown): ActivityActionResult {
  return { error: error instanceof BackendError && [400, 403, 404, 409].includes(error.status) ? error.message : "Không thể lưu hoạt động. Vui lòng thử lại.", success: "" };
}
async function authorizedToken() {
  await assertRequestOrigin();
  await requireRole("organizer");
  return (await getAccessToken()) ?? "";
}
function invalidate() {
  revalidatePath("/");
  revalidatePath("/sinh-vien/hoat-dong");
  revalidatePath("/ban-to-chuc/tong-quan");
  revalidatePath("/ban-to-chuc/hoat-dong");
  revalidatePath("/ban-to-chuc/dang-ky");
}
export async function saveActivity(id: string | null, _previous: ActivityActionResult, form: FormData): Promise<ActivityActionResult> {
  void _previous;
  if (isDemoMode()) return { error: "Bản mẫu không lưu thay đổi.", success: "" };
  const token = await authorizedToken();
  const parsed = parseActivityInput(form);
  if (!parsed.ok) return { error: parsed.error, success: "" };
  const rawCover = form.get("coverImage");
  const coverFile = rawCover instanceof File && rawCover.size > 0 ? rawCover : null;
  if (coverFile) {
    const coverCheck = await validateCoverFile(coverFile);
    if (!coverCheck.ok) return { error: coverCheck.error, success: "" };
  }
  let createdId: string;
  try {
    const path = id ? activityDetailPath(id) : "/api/v1/activities";
    const status = String(form.get("status") ?? "draft");
    if (!id && status !== "draft" && status !== "open") return { error: "Trạng thái khởi tạo không hợp lệ.", success: "" };
    const body = id ? parsed.value : { ...parsed.value, status };
    const result = await fetchBackendJson<Activity>(path, token, { method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (coverFile) {
      const savedCover = await saveCoverImage(id ?? result.id, coverFile);
      if (!savedCover.ok) return { error: savedCover.error, success: "" };
    }
    invalidate();
    if (id) { revalidatePath(`/ban-to-chuc/hoat-dong/${id}/chinh-sua`); return { error: "", success: "Đã lưu hoạt động." }; }
    createdId = result.id;
  } catch (error) { return fail(error); }
  redirect(`/ban-to-chuc/hoat-dong/${createdId}/chinh-sua`);
}
export async function changeActivityStatus(id: string, current: ActivityStatus, target: ActivityStatus, _previous: ActivityActionResult): Promise<ActivityActionResult> {
  void _previous;
  if (isDemoMode()) return { error: "Bản mẫu không lưu thay đổi.", success: "" };
  const token = await authorizedToken();
  if (!allowedActivityTransitions(current).includes(target as "open" | "closed" | "cancelled")) return { error: "Không thể chuyển trạng thái này.", success: "" };
  try {
    await fetchBackendJson<Activity>(activityStatusPath(id), token, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: target }) });
    invalidate(); revalidatePath(`/ban-to-chuc/hoat-dong/${id}/chinh-sua`);
    return { error: "", success: "Đã cập nhật trạng thái." };
  } catch (error) { return fail(error); }
}
