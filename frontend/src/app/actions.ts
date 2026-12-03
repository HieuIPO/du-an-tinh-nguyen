"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homeForRole, parseRole } from "@/lib/foundation";
import { DEMO_COOKIE, isDemoMode } from "@/lib/server/session";

export async function enterDemo(data: FormData) {
  if (!isDemoMode()) redirect("/dang-nhap");
  const role = parseRole(typeof data.get("role") === "string" ? data.get("role") as string : undefined);
  if (!role) redirect("/dang-nhap");
  (await cookies()).set(DEMO_COOKIE, role, { httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: 3600 });
  redirect(homeForRole(role));
}
export async function leaveDemo() {
  (await cookies()).delete(DEMO_COOKIE);
  redirect("/dang-nhap");
}
