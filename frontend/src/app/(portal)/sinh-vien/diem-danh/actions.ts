"use server";

import { revalidatePath } from "next/cache";
import { checkInPath, type QrCheckInResponse } from "@/lib/attendance-contract";
import { parseQrCheckInInput } from "@/lib/attendance-rules";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { assertRequestOrigin } from "@/lib/server/origin";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";

export interface StudentCheckInState {
  error: string;
  success: string;
  checkIn: QrCheckInResponse | null;
}

function mapCheckInError(error: unknown): StudentCheckInState {
  if (error instanceof BackendError) {
    if (error.status === 401) {
      return {
        error: "Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang hoặc đăng nhập lại.",
        success: "",
        checkIn: null,
      };
    }
    if ([400, 403, 404, 409, 422].includes(error.status)) {
      return { error: error.message, success: "", checkIn: null };
    }
  }
  return { error: "Không thể gửi điểm danh lúc này. Vui lòng thử lại.", success: "", checkIn: null };
}

export async function checkInWithQrAction(
  _previous: StudentCheckInState,
  formData: FormData,
): Promise<StudentCheckInState> {
  void _previous;
  if (isDemoMode()) {
    return { error: "Bản mẫu không ghi dữ liệu điểm danh.", success: "", checkIn: null };
  }

  await assertRequestOrigin();
  await requireRole("student");

  const rawActivityId = formData.get("activityId");
  const rawQrInput = formData.get("qrToken");
  if (typeof rawQrInput !== "string" || (rawActivityId !== null && typeof rawActivityId !== "string")) {
    return { error: "Dữ liệu điểm danh không hợp lệ.", success: "", checkIn: null };
  }

  const parsed = parseQrCheckInInput(rawQrInput, rawActivityId ?? "");
  if (!parsed.ok) {
    return { error: parsed.error, success: "", checkIn: null };
  }

  try {
    const token = (await getAccessToken()) ?? "";
    const result = await fetchBackendJson<QrCheckInResponse>(checkInPath(), token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activityId: parsed.activityId,
        qrToken: parsed.qrToken,
      }),
    });

    revalidatePath("/sinh-vien/diem-danh");
    revalidatePath("/sinh-vien/dang-ky");
    revalidatePath("/sinh-vien/lich-su");

    return {
      error: "",
      success: result.message || "Điểm danh QR thành công.",
      checkIn: result,
    };
  } catch (error) {
    return mapCheckInError(error);
  }
}
