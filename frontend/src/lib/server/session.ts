import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { demoEnabled, homeForRole, parseRole, type Role } from "@/lib/foundation";
import { parseAuthMe, sessionCookieOptions, type AuthTokens } from "@/lib/auth-contract";
import { demoUsers } from "@/data/mock";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import type { SessionUser } from "@/types/domain";

export const DEMO_COOKIE = "volunteer-preview-role";
export const ACCESS_COOKIE = "volunteer-access";
export const REFRESH_COOKIE = "volunteer-refresh";
export function isDemoMode() { return demoEnabled(process.env.NODE_ENV, process.env.DATA_MODE); }
export function isApiMode() { return process.env.DATA_MODE === "api"; }

export async function setAuthCookies(tokens: AuthTokens) {
  const store = await cookies();
  const seconds = Math.max(1, Math.floor((Date.parse(tokens.expiresAt) - Date.now()) / 1000));
  store.set(ACCESS_COOKIE, tokens.accessToken, sessionCookieOptions(process.env.NODE_ENV, seconds));
  store.set(REFRESH_COOKIE, tokens.refreshToken, sessionCookieOptions(process.env.NODE_ENV, 2 * 24 * 3600));
  store.delete(DEMO_COOKIE);
}
export async function clearAuthCookies() {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}
export async function getAccessToken(): Promise<string | null> {
  if (!isApiMode()) return null;
  return (await cookies()).get(ACCESS_COOKIE)?.value ?? null;
}
export async function getSession(): Promise<SessionUser | null> {
  if (isDemoMode()) {
    const role = parseRole((await cookies()).get(DEMO_COOKIE)?.value);
    return role ? demoUsers[role] : null;
  }
  if (!isApiMode()) return null;
  const token = await getAccessToken();
  if (!token) return null;
  try {
    const me = await fetchBackendJson<unknown>("/api/v1/auth/me", token);
    return parseAuthMe(me);
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) return null;
    throw error;
  }
}
export async function requireAuthenticatedSession(): Promise<SessionUser> {
  await connection();
  const user = await getSession();
  if (!user) {
    if (isApiMode() && (await cookies()).has(REFRESH_COOKIE)) redirect("/lam-moi-phien");
    redirect("/dang-nhap");
  }
  return user;
}

export async function requireRole(expected: Role): Promise<SessionUser> {
  const user = await requireAuthenticatedSession();
  if (user.mustChangePassword) redirect("/doi-mat-khau");
  if (user.role !== expected) redirect(homeForRole(user.role));
  return user;
}
