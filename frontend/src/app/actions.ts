"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homeForRole, parseRole } from "@/lib/foundation";
import { parseAuthMe, parseAuthTokens } from "@/lib/auth-contract";
import { revokeCurrentRefresh } from "@/lib/logout-flow";
import { assertRequestOrigin } from "@/lib/server/origin";
import { BackendError, fetchBackendJson, fetchBackendNoContent } from "@/lib/server/api-client";
import { ACCESS_COOKIE, REFRESH_COOKIE, DEMO_COOKIE, clearAuthCookies, isApiMode, isDemoMode, setAuthCookies } from "@/lib/server/session";

export interface FormResult { error: string }
const formError = (error: unknown): FormResult => ({
  error: error instanceof BackendError && [400, 401, 409, 422].includes(error.status)
    ? error.message : "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại.",
});

export async function enterDemo(data: FormData) {
  if (!isDemoMode()) redirect("/dang-nhap");
  await assertRequestOrigin();
  const role = parseRole(typeof data.get("role") === "string" ? data.get("role") as string : undefined);
  if (!role) redirect("/dang-nhap");
  (await cookies()).set(DEMO_COOKIE, role, { httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: 3600 });
  redirect(homeForRole(role));
}

export async function login(_previous: FormResult, data: FormData): Promise<FormResult> {
  if (!isApiMode()) return { error: "Chưa bật chế độ API." };
  await assertRequestOrigin();
  const email = data.get("email"), password = data.get("password");
  if (typeof email !== "string" || !email.trim() || email.length > 254 || typeof password !== "string" || !password) {
    return { error: "Nhập email và mật khẩu hợp lệ." };
  }
  let role: "student" | "organizer";
  try {
    const tokens = parseAuthTokens(await fetchBackendJson<unknown>("/api/v1/auth/login", undefined, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
    }));
    if (!tokens) throw new BackendError(502, "Backend trả token không hợp lệ.");
    const identity = parseAuthMe(await fetchBackendJson<unknown>("/api/v1/auth/me", tokens.accessToken));
    if (!identity) throw new BackendError(502, "Backend trả danh tính không hợp lệ.");
    await setAuthCookies(tokens);
    role = identity.role;
  } catch (error) {
    return formError(error);
  }
  redirect(homeForRole(role));
}

export async function register(_previous: FormResult, data: FormData): Promise<FormResult> {
  if (!isApiMode()) return { error: "Chưa bật chế độ API." };
  await assertRequestOrigin();
  const fullName = data.get("fullName"), studentCode = data.get("studentCode"), email = data.get("email"), password = data.get("password");
  if ([fullName, studentCode, email, password].some(v => typeof v !== "string" || !v.trim() || v.length > 254)) {
    return { error: "Vui lòng nhập đầy đủ thông tin hợp lệ." };
  }
  try {
    await fetchBackendJson("/api/v1/auth/register", undefined, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, studentCode, email, password }),
    });
  } catch (error) {
    return formError(error);
  }
  redirect("/dang-nhap?registered=1");
}

export async function renewSession(_previous: FormResult): Promise<FormResult> {
  void _previous;
  if (!isApiMode()) return { error: "Chưa bật chế độ API." };
  await assertRequestOrigin();
  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return { error: "Phiên đã hết hạn. Vui lòng đăng nhập lại." };
  let role: "student" | "organizer";
  try {
    const tokens = parseAuthTokens(await fetchBackendJson<unknown>("/api/v1/auth/refresh", undefined, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    }));
    if (!tokens) throw new BackendError(502, "Backend trả token không hợp lệ.");
    const identity = parseAuthMe(await fetchBackendJson<unknown>("/api/v1/auth/me", tokens.accessToken));
    if (!identity) throw new BackendError(502, "Backend trả danh tính không hợp lệ.");
    await setAuthCookies(tokens);
    role = identity.role;
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) await clearAuthCookies();
    return formError(error);
  }
  redirect(homeForRole(role));
}

export async function signOut() {
  await assertRequestOrigin();
  if (isDemoMode()) {
    (await cookies()).delete(DEMO_COOKIE);
  } else if (isApiMode()) {
    const store = await cookies();
    const refreshToken = store.get(REFRESH_COOKIE)?.value;
    const accessToken = store.get(ACCESS_COOKIE)?.value;
    let revoked: boolean;
    try {
      revoked = await revokeCurrentRefresh(accessToken ?? null, refreshToken ?? null, {
        logout: (bearer, token) => fetchBackendNoContent("/api/v1/auth/logout", bearer, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: token }),
        }),
        refresh: token => fetchBackendJson<unknown>("/api/v1/auth/refresh", undefined, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: token }),
        }),
      });
    } finally {
      await clearAuthCookies();
    }
    redirect(revoked ? "/dang-nhap" : "/dang-nhap?signedout=local");
  }
  redirect("/dang-nhap");
}
