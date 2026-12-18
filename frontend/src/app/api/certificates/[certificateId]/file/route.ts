import { certificateAccessStatus, certificateDownloadName, certificateFilePath } from "@/lib/certificate-contract";
import { BackendError, fetchBackendPdf } from "@/lib/server/api-client";
import { isValidGuid } from "@/lib/report-contract";
import { getAccessToken, getSession, isApiMode, isDemoMode } from "@/lib/server/session";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(_request: Request, { params }: { params: Promise<{ certificateId: string }> }) {
  const availability = certificateAccessStatus(isDemoMode(), isApiMode(), "student");
  if (availability) return Response.json({ error: availability === 403 ? "Bản xem trước không có giấy thật." : "Chưa kết nối backend." },
    { status: availability, headers: privateHeaders });
  try {
    const user = await getSession();
    const access = certificateAccessStatus(false, true, user?.role ?? null);
    if (access) return Response.json({ error: access === 401 ? "Phiên đăng nhập đã hết hạn." : "Bạn không có quyền truy cập giấy xác nhận này." },
      { status: access, headers: privateHeaders });
    const token = await getAccessToken();
    if (!token) return Response.json({ error: "Phiên đăng nhập đã hết hạn." }, { status: 401, headers: privateHeaders });
    const id = (await params).certificateId;
    if (!isValidGuid(id)) return Response.json({ error: "Mã giấy không tồn tại." }, { status: 404, headers: privateHeaders });
    const bytes = await fetchBackendPdf(certificateFilePath(id), token);
    return new Response(bytes, { status: 200, headers: {
      ...privateHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${certificateDownloadName(id)}"`,
    } });
  } catch (error) {
    const status = error instanceof BackendError && [401, 403, 404, 503].includes(error.status) ? error.status : 502;
    return Response.json({ error: error instanceof BackendError && status !== 502 ? error.message : "Không thể tải giấy lúc này." },
      { status, headers: privateHeaders });
  }
}
