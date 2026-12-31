"use server";

import { revalidatePath } from "next/cache";
import { profileInput } from "@/lib/profile-input";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { assertRequestOrigin } from "@/lib/server/origin";
import type { MyProfile } from "@/types/domain";

export async function updateProfile(_previous: { error: string; success: string }, data: FormData) {
  if (isDemoMode()) return { error: "Bản mẫu không lưu dữ liệu.", success: "" };
  await assertRequestOrigin();
  await requireRole("student");
  const input = profileInput(data);
  if (!input) return { error: "Hồ sơ không hợp lệ. Kiểm tra họ tên và số điện thoại.", success: "" };
  try {
    await fetchBackendJson<MyProfile>("/api/v1/me/profile", (await getAccessToken()) ?? "", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
    });
  } catch (error) {
    return { error: error instanceof BackendError && [400, 409, 422].includes(error.status)
      ? error.message : "Không thể cập nhật hồ sơ lúc này.", success: "" };
  }
  revalidatePath("/sinh-vien/ho-so");
  revalidatePath("/ban-to-chuc/sinh-vien");
  return { error: "", success: "Đã lưu hồ sơ." };
}
