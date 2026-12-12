"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { activityDetailPath } from "@/lib/activity-query";
import { activityStatusPath, allowedActivityTransitions, parseActivityInput } from "@/lib/activity-input";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { saveCoverImage, validateCoverFile } from "@/lib/server/cover-storage";
import { saveCancelReason } from "@/lib/server/activity-meta-storage";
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
  revalidatePath("/ban-to-chuc/diem-danh");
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
    const status = String(form.get("status") ?? "").trim();
    const currentStatus = String(form.get("currentStatus") ?? "").trim() as ActivityStatus;
    if (!id) {
      const createStatus = status || "draft";
      if (createStatus !== "draft" && createStatus !== "open") return { error: "Trạng thái khởi tạo không hợp lệ.", success: "" };
      const body = { ...parsed.value, status: createStatus };
      const result = await fetchBackendJson<Activity>(path, token, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (coverFile) {
        const savedCover = await saveCoverImage(result.id, coverFile);
        if (!savedCover.ok) return { error: savedCover.error, success: "" };
      }
      invalidate();
      createdId = result.id;
    } else {
      await fetchBackendJson<Activity>(path, token, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.value) });
      if (status && currentStatus && status !== currentStatus) {
        if (!allowedActivityTransitions(currentStatus).includes(status as "open" | "closed" | "cancelled")) {
          return { error: "Không thể chuyển sang trạng thái đã chọn.", success: "" };
        }
        const cancelReason = String(form.get("cancelReason") ?? "").trim();
        if (status === "cancelled" && cancelReason.length < 5) {
          return { error: "Vui lòng nhập lý do hủy hoạt động (ít nhất 5 ký tự).", success: "" };
        }
        await fetchBackendJson<Activity>(activityStatusPath(id), token, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
        if (status === "cancelled") {
          await saveCancelReason(id, cancelReason);
        }
      }
      if (coverFile) {
        const savedCover = await saveCoverImage(id, coverFile);
        if (!savedCover.ok) return { error: savedCover.error, success: "" };
      }
      invalidate();
      revalidatePath(`/ban-to-chuc/hoat-dong/${id}/chinh-sua`);
      return { error: "", success: "Đã lưu hoạt động." };
    }
  } catch (error) { return fail(error); }
  redirect(`/ban-to-chuc/hoat-dong/${createdId}/chinh-sua`);
}
export async function changeActivityStatus(
  id: string,
  current: ActivityStatus,
  target: ActivityStatus,
  _previous: ActivityActionResult,
  reason = "",
): Promise<ActivityActionResult> {
  void _previous;
  if (isDemoMode()) return { error: "Bản mẫu không lưu thay đổi.", success: "" };
  const token = await authorizedToken();
  if (!allowedActivityTransitions(current).includes(target as "open" | "closed" | "cancelled")) return { error: "Không thể chuyển trạng thái này.", success: "" };
  const cleanReason = reason.trim();
  if (target === "cancelled" && (cleanReason.length < 5 || cleanReason.length > 500)) {
    return { error: "Vui lòng nhập lý do hủy hoạt động (từ 5 đến 500 ký tự).", success: "" };
  }
  try {
    await fetchBackendJson<Activity>(activityStatusPath(id), token, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: target }) });
    if (target === "cancelled") {
      await saveCancelReason(id, cleanReason);
    }
    invalidate(); revalidatePath(`/ban-to-chuc/hoat-dong/${id}/chinh-sua`);
    return { error: "", success: "Đã cập nhật trạng thái." };
  } catch (error) { return fail(error); }
}
