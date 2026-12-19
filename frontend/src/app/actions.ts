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
  const identifier = data.get("identifier") ?? data.get("email"), password = data.get("password");
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 254 || typeof password !== "string" || !password) {
    return { error: "Nhập mã sinh viên (hoặc email) và mật khẩu hợp lệ." };
  }
  let role: "student" | "organizer";
  let mustChangePassword: boolean;
  try {
    const tokens = parseAuthTokens(await fetchBackendJson<unknown>("/api/v1/auth/login", undefined, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: identifier.trim(), email: identifier.trim(), password }),
    }));
    if (!tokens) throw new BackendError(502, "Backend trả token không hợp lệ.");
    const identity = parseAuthMe(await fetchBackendJson<unknown>("/api/v1/auth/me", tokens.accessToken));
    if (!identity) throw new BackendError(502, "Backend trả danh tính không hợp lệ.");
    await setAuthCookies(tokens);
    role = identity.role;
    mustChangePassword = Boolean(identity.mustChangePassword || tokens.mustChangePassword);
  } catch (error) {
    return formError(error);
  }
  if (mustChangePassword) redirect("/doi-mat-khau");
  redirect(homeForRole(role));
}

export async function register(_previous: FormResult, _data: FormData): Promise<FormResult> {
  void _previous;
  void _data;
  redirect("/dang-nhap?registerClosed=1");
}

export async function changePassword(_previous: FormResult, data: FormData): Promise<FormResult> {
  void _previous;
  if (!isApiMode()) return { error: "Chưa bật chế độ API." };
  await assertRequestOrigin();
  const accessToken = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!accessToken) redirect("/dang-nhap");
  const currentPassword = data.get("currentPassword");
  const newPassword = data.get("newPassword");
  const confirmPassword = data.get("confirmPassword");
  if (typeof currentPassword !== "string" || !currentPassword || typeof newPassword !== "string" || newPassword.length < 8) {
    return { error: "Mật khẩu mới phải có ít nhất 8 ký tự." };
  }
  if (newPassword !== confirmPassword) {
    return { error: "Xác nhận mật khẩu mới không khớp." };
  }
  let role: "student" | "organizer";
  try {
    const tokens = parseAuthTokens(await fetchBackendJson<unknown>("/api/v1/auth/change-password", accessToken, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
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

export interface ForgotPasswordResult { error: string; success?: string }
export async function forgotPassword(_previous: ForgotPasswordResult, data: FormData): Promise<ForgotPasswordResult> {
  void _previous;
  if (!isApiMode()) return { error: "Chưa bật chế độ API." };
  await assertRequestOrigin();
  const identifier = data.get("identifier");
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 254) {
    return { error: "Vui lòng nhập mã sinh viên hoặc email hợp lệ." };
  }
  try {
    const res = await fetchBackendJson<{ message?: string }>("/api/v1/auth/forgot-password", undefined, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: identifier.trim() }),
    });
    return {
      error: "",
      success: res?.message || "Nếu tài khoản tồn tại trong hệ thống, mật khẩu tạm mới đã được gửi tới email đã đăng ký.",
    };
  } catch (error) {
    return formError(error);
  }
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
    if (identity.mustChangePassword || tokens.mustChangePassword) redirect("/doi-mat-khau");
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
