"use server";

import { revalidatePath } from "next/cache";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { assertRequestOrigin } from "@/lib/server/origin";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";

export interface SendInitialPasswordsResult {
  totalTargeted: number;
  sentCount: number;
  failedCount: number;
  failures: { studentId: string; studentCode: string; email: string; reason: string }[];
}

export interface ResetStudentPasswordResult {
  studentId: string;
  studentCode: string;
  email: string;
  emailSent: boolean;
  errorMessage?: string | null;
}

export async function sendInitialPasswordsAction(
  mode: "unsent" | "failed" | "selected",
  studentIds?: string[],
): Promise<{ ok: true; data: SendInitialPasswordsResult } | { ok: false; error: string }> {
  if (isDemoMode()) {
    return { ok: false, error: "Bản mẫu không hỗ trợ gửi email." };
  }

  await assertRequestOrigin();
  await requireRole("organizer");
  const token = (await getAccessToken()) ?? "";

  try {
    const data = await fetchBackendJson<SendInitialPasswordsResult>("/api/v1/students/send-initial-passwords", token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, studentIds }),
    });
    revalidatePath("/ban-to-chuc/sinh-vien");
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof BackendError ? error.message : "Không thể gửi mật khẩu qua email lúc này.",
    };
  }
}

export async function resetStudentPasswordAction(
  studentId: string,
): Promise<{ ok: true; data: ResetStudentPasswordResult } | { ok: false; error: string }> {
  if (isDemoMode()) {
    return { ok: false, error: "Bản mẫu không hỗ trợ cấp lại mật khẩu." };
  }

  await assertRequestOrigin();
  await requireRole("organizer");
  const token = (await getAccessToken()) ?? "";

  try {
    const data = await fetchBackendJson<ResetStudentPasswordResult>(
      `/api/v1/students/${encodeURIComponent(studentId)}/reset-password`,
      token,
      { method: "POST" },
    );
    revalidatePath("/ban-to-chuc/sinh-vien");
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof BackendError ? error.message : "Không thể cấp lại mật khẩu cho sinh viên này.",
    };
  }
}
