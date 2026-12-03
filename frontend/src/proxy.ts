import { NextResponse, type NextRequest } from "next/server";
import { demoEnabled, homeForRole, parseRole } from "@/lib/foundation";

export function proxy(request: NextRequest) {
  const role = demoEnabled(process.env.NODE_ENV, process.env.DATA_MODE)
    ? parseRole(request.cookies.get("volunteer-preview-role")?.value) : null;
  if (!role) return NextResponse.redirect(new URL("/dang-nhap", request.url));
  const required = request.nextUrl.pathname.startsWith("/ban-to-chuc") ? "organizer" : "student";
  if (role !== required) return NextResponse.redirect(new URL(homeForRole(role), request.url));
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = { matcher: ["/sinh-vien/:path*", "/ban-to-chuc/:path*"] };
