"use server";

import { revalidatePath } from "next/cache";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { assertRequestOrigin } from "@/lib/server/origin";
import { registrationListPath, registrationStatusPath } from "@/lib/workflow-path";
import type { Registration } from "@/types/domain";

export interface WorkflowResult { error: string; success: string }
const unavailable = { error: "Bản mẫu không ghi dữ liệu.", success: "" };
function failed(error: unknown): WorkflowResult {
  return { error: error instanceof BackendError && [400, 403, 404, 409, 422].includes(error.status)
    ? error.message : "Không thể thực hiện thao tác. Vui lòng thử lại.", success: "" };
}

export async function registerForActivity(activityId: string, _previous: WorkflowResult): Promise<WorkflowResult> {
  void _previous;
  if (isDemoMode()) return unavailable;
  await assertRequestOrigin();
  await requireRole("student");
  try {
    await fetchBackendJson<Registration>(registrationListPath(activityId), (await getAccessToken()) ?? "", { method: "POST" });
    revalidatePath("/sinh-vien/dang-ky");
    revalidatePath(`/sinh-vien/hoat-dong/${activityId}`);
    return { error: "", success: "Đã gửi đăng ký. Hãy theo dõi trạng thái duyệt." };
  } catch (error) { return failed(error); }
}

export async function changeRegistration(registrationId: string, status: "cancelled" | "approved" | "rejected", _previous: WorkflowResult, data: FormData): Promise<WorkflowResult> {
  void _previous;
  if (isDemoMode()) return unavailable;
  await assertRequestOrigin();
  await requireRole(status === "cancelled" ? "student" : "organizer");
  const reason = typeof data.get("reason") === "string" ? (data.get("reason") as string).trim() : "";
  if (status === "rejected" && (reason.length < 3 || reason.length > 500)) return { error: "Lý do từ chối phải từ 3 đến 500 ký tự.", success: "" };
  try {
    const updated = await fetchBackendJson<Registration>(registrationStatusPath(registrationId), (await getAccessToken()) ?? "", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, reason: reason || null }),
    });
    revalidatePath("/sinh-vien/dang-ky");
    revalidatePath("/ban-to-chuc/dang-ky");
    revalidatePath("/ban-to-chuc/tong-quan");
    revalidatePath("/ban-to-chuc/hoat-dong");
    if (updated?.activityId) revalidatePath(`/sinh-vien/hoat-dong/${updated.activityId}`);
    return { error: "", success: status === "cancelled" ? "Đã hủy đăng ký." : status === "approved" ? "Đã duyệt." : "Đã từ chối." };
  } catch (error) { return failed(error); }
}
