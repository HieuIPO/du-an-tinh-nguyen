"use server";

import { revalidatePath } from "next/cache";
import path from "node:path";
import { redirect } from "next/navigation";
import { activityDetailPath } from "@/lib/activity-query";
import { activityStatusPath, allowedActivityTransitions, parseActivityInput } from "@/lib/activity-input";
import { BackendError, fetchBackendJson, fetchBackendNoContent } from "@/lib/server/api-client";
import { activityDeletionCheckPath, parseDeletionCheck, canConfirmDeletion, type ActivityDeletionCheck } from "@/lib/activity-deletion";
import { removeIndexedActivityMetadata } from "@/lib/deletion-metadata";
import { saveCoverImage, validateCoverFile } from "@/lib/server/cover-storage";
import { saveCancelReason } from "@/lib/server/activity-meta-storage";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { assertRequestOrigin } from "@/lib/server/origin";
import type { Activity, ActivityStatus } from "@/types/domain";

export interface ActivityActionResult { error: string; success: string; timestamp?: number }
function fail(error: unknown): ActivityActionResult {
  return {
    error: error instanceof BackendError && [400, 403, 404, 409, 422].includes(error.status)
      ? error.message
      : "Không thể lưu hoạt động. Vui lòng thử lại.",
    success: "",
    timestamp: Date.now(),
  };
}
async function authorizedToken() {
  await assertRequestOrigin();
  await requireRole("organizer");
  return (await getAccessToken()) ?? "";
}
function invalidate() {
  revalidatePath("/");
  revalidatePath("/sinh-vien/hoat-dong");
  revalidatePath("/sinh-vien/dang-ky");
  revalidatePath("/ban-to-chuc/tong-quan");
  revalidatePath("/ban-to-chuc/hoat-dong");
  revalidatePath("/ban-to-chuc/dang-ky");
  revalidatePath("/ban-to-chuc/diem-danh");
}
export async function saveActivity(id: string | null, _previous: ActivityActionResult, form: FormData): Promise<ActivityActionResult> {
  void _previous;
  if (isDemoMode()) return { error: "Bản mẫu không lưu thay đổi.", success: "", timestamp: Date.now() };
  let createdId: string;
  let createCoverError = false;
  try {
    const token = await authorizedToken();
    const parsed = parseActivityInput(form);
    if (!parsed.ok) return { error: parsed.error, success: "", timestamp: Date.now() };
    const rawCover = form.get("coverImage");
    const coverFile = rawCover instanceof File && rawCover.size > 0 ? rawCover : null;
    if (coverFile) {
      const coverCheck = await validateCoverFile(coverFile);
      if (!coverCheck.ok) return { error: coverCheck.error, success: "", timestamp: Date.now() };
    }
    const path = id ? activityDetailPath(id) : "/api/v1/activities";
    const status = String(form.get("status") ?? "").trim();
    const currentStatus = String(form.get("currentStatus") ?? "").trim() as ActivityStatus;
    if (!id) {
      const createStatus = status || "draft";
      if (createStatus !== "draft" && createStatus !== "open") return { error: "Trạng thái khởi tạo không hợp lệ.", success: "", timestamp: Date.now() };
      const body = { ...parsed.value, status: createStatus };
      const result = await fetchBackendJson<Activity>(path, token, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (coverFile) {
        const savedCover = await saveCoverImage(result.id, coverFile);
        if (!savedCover.ok) createCoverError = true;
      }
      invalidate();
      createdId = result.id;
    } else {
      await fetchBackendJson<Activity>(path, token, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.value) });
      if (status && currentStatus && status !== currentStatus) {
        if (!allowedActivityTransitions(currentStatus).includes(status as "open" | "closed" | "cancelled")) {
          return { error: "Không thể chuyển sang trạng thái đã chọn.", success: "", timestamp: Date.now() };
        }
        const cancelReason = String(form.get("cancelReason") ?? "").trim();
        if (status === "cancelled" && cancelReason.length < 5) {
          return { error: "Vui lòng nhập lý do hủy hoạt động (ít nhất 5 ký tự).", success: "", timestamp: Date.now() };
        }
        await fetchBackendJson<Activity>(activityStatusPath(id), token, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
        if (status === "cancelled") {
          await saveCancelReason(id, cancelReason);
        }
      }
      if (coverFile) {
        const savedCover = await saveCoverImage(id, coverFile);
        if (!savedCover.ok) return { error: savedCover.error, success: "", timestamp: Date.now() };
      }
      invalidate();
      revalidatePath(`/ban-to-chuc/hoat-dong/${id}/chinh-sua`);
      return { error: "", success: "Đã lưu thay đổi hoạt động.", timestamp: Date.now() };
    }
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    return fail(error);
  }
  redirect(`/ban-to-chuc/hoat-dong/${createdId}/chinh-sua?created=1${createCoverError ? "&coverError=1" : ""}`);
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

export type DeletionPreviewResult = { check: ActivityDeletionCheck | null; error: string };
export async function previewActivityDeletion(id: string): Promise<DeletionPreviewResult> {
  if (isDemoMode()) return { check: null, error: "Bản mẫu không xóa dữ liệu." };
  const token = await authorizedToken();
  try {
    const raw = await fetchBackendJson<unknown>(activityDeletionCheckPath(id), token);
    const check = parseDeletionCheck(raw, id);
    return check ? { check, error: "" } : { check: null, error: "Dữ liệu kiểm tra xóa không hợp lệ. Không thể tiếp tục." };
  } catch (error) {
    return { check: null, error: error instanceof BackendError && [403, 404, 409].includes(error.status) ? error.message : "Không thể kiểm tra điều kiện xóa. Vui lòng thử lại." };
  }
}
export type DeleteActivityResult = { deleted: boolean; conflict: boolean; error: string; cleanupWarning: string };
export async function deleteActivityConfirmed(id: string, status: ActivityStatus): Promise<DeleteActivityResult> {
  const failure = (error: string, conflict = false): DeleteActivityResult => ({ deleted: false, conflict, error, cleanupWarning: "" });
  if (isDemoMode()) return failure("Bản mẫu không xóa dữ liệu.");
  const token = await authorizedToken();
  let detailPath: string;
  try { detailPath = activityDetailPath(id); }
  catch { return failure("Mã hoạt động không hợp lệ."); }
  if (status !== "draft" && status !== "cancelled") return failure("Chỉ xóa được bản nháp hoặc hoạt động đã hủy.");
  try {
    // Recheck server-side immediately before DELETE; backend performs its own atomic checks again.
    const check = parseDeletionCheck(await fetchBackendJson<unknown>(activityDeletionCheckPath(id), token), id);
    if (!canConfirmDeletion(check, status)) return failure("Hoạt động không đủ điều kiện xóa. Vui lòng kiểm tra lại.", true);
    await fetchBackendNoContent(`${detailPath}?confirm=true`, token, { method: "DELETE" }, 204);
  } catch (error) {
    if (error instanceof BackendError && error.status === 409) return failure("Dữ liệu hoạt động đã thay đổi. Vui lòng kiểm tra lại.", true);
    return failure(error instanceof BackendError && [400, 403, 404].includes(error.status) ? error.message : "Không thể xóa hoạt động. Vui lòng thử lại.");
  }
  const dir = process.env.UPLOAD_DIR || path.join(process.cwd(), ".uploads", "activity-covers");
  const warnings = await removeIndexedActivityMetadata(dir, id);
  try {
    invalidate();
    revalidatePath(`/ban-to-chuc/hoat-dong/${id}/chinh-sua`);
  } catch {
    warnings.push("Không thể làm mới bộ nhớ đệm giao diện; vui lòng tải lại trang.");
  }
  return { deleted: true, conflict: false, error: "", cleanupWarning: warnings.join(" ") };
}
