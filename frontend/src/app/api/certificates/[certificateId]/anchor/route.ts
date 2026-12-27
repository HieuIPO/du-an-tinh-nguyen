import { certificateAccessStatus, certificateAnchorPath, isCertificateMetadata } from "@/lib/certificate-contract";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { assertRequestOrigin } from "@/lib/server/origin";
import { isValidGuid } from "@/lib/report-contract";
import { getAccessToken, getSession, isApiMode, isDemoMode } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function POST(_request: Request, { params }: { params: Promise<{ certificateId: string }> }) {
  const availability = certificateAccessStatus(isDemoMode(), isApiMode(), "student");
  if (availability) {
    return Response.json(
      { error: availability === 403 ? "Bản xem trước không hỗ trợ neo Blockchain." : "Chưa kết nối backend." },
      { status: availability, headers: privateHeaders },
    );
  }
  try {
    await assertRequestOrigin();
    const user = await getSession();
    if (!user) return Response.json({ error: "Phiên đăng nhập đã hết hạn." }, { status: 401, headers: privateHeaders });
    if (user.role !== "organizer") {
      return Response.json({ error: "Chỉ Ban tổ chức mới có quyền ký số giấy xác nhận lên Blockchain." }, { status: 403, headers: privateHeaders });
    }
    const token = await getAccessToken();
    if (!token) return Response.json({ error: "Phiên đăng nhập đã hết hạn." }, { status: 401, headers: privateHeaders });

    const id = (await params).certificateId;
    if (!isValidGuid(id)) return Response.json({ error: "Mã giấy không tồn tại." }, { status: 404, headers: privateHeaders });

    const result = await fetchBackendJson<unknown>(certificateAnchorPath(id), token, { method: "POST" });
    if (!isCertificateMetadata(result)) {
      return Response.json({ error: "Dữ liệu phản hồi từ backend không hợp lệ." }, { status: 502, headers: privateHeaders });
    }
    return Response.json(result, { headers: privateHeaders });
  } catch (error) {
    const status = error instanceof BackendError && [401, 403, 404, 422, 503].includes(error.status) ? error.status : 502;
    return Response.json(
      { error: error instanceof BackendError && status !== 502 ? error.message : "Không thể neo giấy lên Blockchain lúc này." },
      { status, headers: privateHeaders },
    );
  }
}
