import { NextResponse, type NextRequest } from "next/server";
import { demoEnabled, homeForRole, parseRole } from "@/lib/foundation";

export function proxy(request: NextRequest) {
  if (demoEnabled(process.env.NODE_ENV, process.env.DATA_MODE)) {
    const role = parseRole(request.cookies.get("volunteer-preview-role")?.value);
    if (!role) return NextResponse.redirect(new URL("/dang-nhap", request.url));
    const required = request.nextUrl.pathname.startsWith("/ban-to-chuc") ? "organizer" : "student";
    if (role !== required) return NextResponse.redirect(new URL(homeForRole(role), request.url));
  } else if (process.env.DATA_MODE === "api") {
    // Cookie existence only speeds up redirects; each layout and backend validates identity and ownership.
    if (!request.cookies.has("volunteer-access")) {
      return NextResponse.redirect(new URL(request.cookies.has("volunteer-refresh") ? "/lam-moi-phien" : "/dang-nhap", request.url));
    }
  } else {
    return NextResponse.redirect(new URL("/dang-nhap", request.url));
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = { matcher: ["/sinh-vien/:path*", "/ban-to-chuc/:path*"] };
