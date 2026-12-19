import { certificateVerifyPath, normalizeSha256Hex } from "@/lib/certificate-contract";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { isValidGuid } from "@/lib/report-contract";
import { isApiMode, isDemoMode } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const publicHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request, { params }: { params: Promise<{ certificateId: string }> }) {
  if (isDemoMode() || !isApiMode()) {
    return Response.json(
      { error: "Chế độ hiện tại chưa kết nối backend thật để xác minh." },
      { status: 503, headers: publicHeaders },
    );
  }

  const id = (await params).certificateId;
  if (!isValidGuid(id)) {
    return Response.json({ error: "Mã giấy xác nhận không hợp lệ." }, { status: 400, headers: publicHeaders });
  }

  const url = new URL(request.url);
  const rawSha = url.searchParams.get("sha256");
  let normalizedSha: string | undefined;
  if (rawSha && rawSha.trim()) {
    const parsed = normalizeSha256Hex(rawSha);
    if (!parsed) {
      return Response.json({ error: "Mã SHA-256 phải gồm đúng 64 ký tự hex." }, { status: 400, headers: publicHeaders });
    }
    normalizedSha = parsed;
  }

  try {
    const result = await fetchBackendJson<unknown>(certificateVerifyPath(id, normalizedSha));
    return Response.json(result, { headers: publicHeaders });
  } catch (error) {
    const status = error instanceof BackendError && [400, 404, 422, 503].includes(error.status) ? error.status : 502;
    return Response.json(
      { error: error instanceof BackendError && status !== 502 ? error.message : "Không thể xác minh giấy xác nhận lúc này." },
      { status, headers: publicHeaders },
    );
  }
}
