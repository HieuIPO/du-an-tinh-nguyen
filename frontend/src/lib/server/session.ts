import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { demoEnabled, homeForRole, parseRole, type Role } from "@/lib/foundation";
import { demoUsers } from "@/data/mock";

export const DEMO_COOKIE = "volunteer-preview-role";
export function isDemoMode() { return demoEnabled(process.env.NODE_ENV, process.env.DATA_MODE); }
export async function getSession() {
  // shortcut: preview cookie chỉ dùng development, thay bằng phiên JWT xác minh phía server khi nối API.
  if (!isDemoMode()) return null;
  const role = parseRole((await cookies()).get(DEMO_COOKIE)?.value);
  return role ? demoUsers[role] : null;
}
export async function requireRole(expected: Role) {
  const user = await getSession();
  if (!user) redirect("/dang-nhap");
  if (user.role !== expected) redirect(homeForRole(user.role));
  return user;
}
