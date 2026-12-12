"use server";

import { revalidatePath } from "next/cache";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { assertRequestOrigin } from "@/lib/server/origin";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import {
  activityFeedbackSubmitPath,
  isValidGuid,
  mapFeedbackSubmitError,
  parseFeedbackInput,
  type FeedbackItem,
} from "@/lib/report-contract";

export interface FeedbackActionResult {
  error: string;
  success: string;
}

export async function submitFeedback(
  activityId: string,
  _previous: FeedbackActionResult,
  data: FormData,
): Promise<FeedbackActionResult> {
  void _previous;
  if (isDemoMode()) {
    return { error: "Bản mẫu không ghi dữ liệu.", success: "" };
  }

  await assertRequestOrigin();
  await requireRole("student");

  if (!isValidGuid(activityId)) {
    return { error: "Mã hoạt động không hợp lệ.", success: "" };
  }

  const parsed = parseFeedbackInput(data);
  if (!parsed.ok) {
    return { error: parsed.error, success: "" };
  }

  try {
    await fetchBackendJson<FeedbackItem>(
      activityFeedbackSubmitPath(activityId),
      (await getAccessToken()) ?? "",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.value),
      },
    );
    revalidatePath("/sinh-vien/phan-hoi");
    revalidatePath("/ban-to-chuc/phan-hoi");
    return {
      error: "",
      success: "Đã gửi phản hồi thành công. Cảm ơn đóng góp của bạn.",
    };
  } catch (error) {
    if (error instanceof BackendError) {
      return { error: mapFeedbackSubmitError(error.status), success: "" };
    }
    return {
      error: "Không thể gửi phản hồi lúc này. Vui lòng thử lại.",
      success: "",
    };
  }
}
