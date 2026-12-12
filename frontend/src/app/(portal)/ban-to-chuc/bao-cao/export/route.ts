import { NextResponse, type NextRequest } from "next/server";
import { exportOrganizerActivityXlsx } from "@/lib/server/report-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const activityId = request.nextUrl.searchParams.get("activity") ?? "";
  const result = await exportOrganizerActivityXlsx(activityId);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      {
        status: result.status,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }

  return new Response(result.bytes, {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "Content-Disposition": result.contentDisposition,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
