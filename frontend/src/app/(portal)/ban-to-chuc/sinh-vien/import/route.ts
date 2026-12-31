import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { backendUrl } from "@/lib/foundation";
import { parseBackendJson } from "@/lib/api-response";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isApiMode()) {
    return NextResponse.json({ error: "Chức năng nhập danh sách chỉ hoạt động ở chế độ API." }, { status: 400 });
  }

  await requireRole("organizer");
  const token = (await getAccessToken()) ?? "";
  const base = process.env.DOTNET_API_URL;
  if (!base) {
    return NextResponse.json({ error: "Chưa cấu hình DOTNET_API_URL." }, { status: 503 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Vui lòng chọn file .xlsx hoặc .csv hợp lệ." }, { status: 400 });
    }

    const outbound = new FormData();
    outbound.append("file", file, file.name);

    const response = await fetch(backendUrl(base, "/api/v1/students/import"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: outbound,
      cache: "no-store",
    });

    if (!response.ok) {
      const problem = (await response.json().catch(() => null)) as { title?: unknown; detail?: unknown } | null;
      const detail = typeof problem?.detail === "string" && problem.detail.trim() ? problem.detail.trim() : "";
      const title = typeof problem?.title === "string" && problem.title.trim() ? problem.title.trim() : "";
      return NextResponse.json(
        { error: detail || title || "Không thể nhập danh sách sinh viên." },
        { status: response.status },
      );
    }

    const data = await parseBackendJson<unknown>(response);
    revalidatePath("/ban-to-chuc/sinh-vien");
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const status = typeof (error as { status?: number })?.status === "number" ? (error as { status: number }).status : 500;
    const message = error instanceof Error ? error.message : "Không thể nhập danh sách sinh viên.";
    return NextResponse.json({ error: message }, { status });
  }
}
