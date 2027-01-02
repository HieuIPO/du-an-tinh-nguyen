"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { BackendError, fetchBackendJson, fetchBackendNoContent } from "@/lib/server/api-client";
import { getAccessToken, getSession, isDemoMode } from "@/lib/server/session";
import { assertRequestOrigin } from "@/lib/server/origin";
import { notificationReadPath } from "@/lib/notification-path";

export interface NoticeResult { error: string; success: string }
async function authenticatedToken() {
  const user = await getSession();
  if (!user) redirect("/dang-nhap");
  return (await getAccessToken()) ?? "";
}
function failed(error: unknown): NoticeResult {
  return { error: error instanceof BackendError && [400, 403, 404].includes(error.status) ? error.message : "Không thể cập nhật thông báo.", success: "" };
}
function invalidateInbox() {
  revalidatePath("/sinh-vien", "layout");
  revalidatePath("/sinh-vien/thong-bao");
  revalidatePath("/ban-to-chuc/thong-bao");
}
export async function markNoticeRead(id: string, _previous: NoticeResult): Promise<NoticeResult> {
  void _previous;
  if (isDemoMode()) return { error: "Bản mẫu không lưu thông báo.", success: "" };
  await assertRequestOrigin();
  const token = await authenticatedToken();
  try {
    await fetchBackendNoContent(notificationReadPath(id), token, { method: "PATCH" });
    invalidateInbox();
    return { error: "", success: "Đã đánh dấu đã đọc." };
  } catch (error) { return failed(error); }
}
export async function markAllNoticesRead(_previous: NoticeResult): Promise<NoticeResult> {
  void _previous;
  if (isDemoMode()) return { error: "Bản mẫu không lưu thông báo.", success: "" };
  await assertRequestOrigin();
  const token = await authenticatedToken();
  try {
    await fetchBackendJson<{ markedCount: number }>("/api/v1/me/notifications/read-all", token, { method: "POST" });
    invalidateInbox();
    return { error: "", success: "Đã đánh dấu tất cả đã đọc." };
  } catch (error) { return failed(error); }
}
