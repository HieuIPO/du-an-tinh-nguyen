import { NextResponse } from "next/server";
import { BackendError, fetchBackendFile } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isApiMode()) {
    return NextResponse.json({ error: "Chức năng tải file mẫu chỉ hoạt động ở chế độ API." }, { status: 400 });
  }

  await requireRole("organizer");
  const token = (await getAccessToken()) ?? "";
  try {
    const file = await fetchBackendFile("/api/v1/students/import-template", token);
    return new Response(file.bytes, {
      status: 200,
      headers: {
        "Content-Type": file.contentType || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${file.filename || "mau-nhap-sinh-vien.xlsx"}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const status = error instanceof BackendError ? error.status : 500;
    const message = error instanceof BackendError ? error.message : "Không thể tải file mẫu.";
    return NextResponse.json({ error: message }, { status });
  }
}
