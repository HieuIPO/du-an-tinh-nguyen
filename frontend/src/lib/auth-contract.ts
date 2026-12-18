import type { SessionUser } from "../types/domain";

const guid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseAuthMe(value: unknown): SessionUser | null {
  if (!value || typeof value !== "object") return null;
  const user = value as Record<string, unknown>;
  if (typeof user.id !== "string" || !guid.test(user.id) ||
      typeof user.fullName !== "string" || !user.fullName.trim() ||
      (user.role !== "student" && user.role !== "organizer")) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    role: user.role,
    organizationId: typeof user.organizationId === "string" ? user.organizationId : null,
    organizationName: typeof user.organizationName === "string" ? user.organizationName : null,
    mustChangePassword: user.mustChangePassword === true,
  };
}

export function sessionCookieOptions(nodeEnv: string | undefined, maxAge: number) {
  return {
    httpOnly: true as const,
    secure: nodeEnv === "production",
    sameSite: "lax" as const,
    path: "/" as const,
    maxAge: Math.max(0, Math.floor(maxAge)),
  };
}

export function isSameOrigin(origin: string | null, expectedOrigin: string | null): boolean {
  if (!origin || !expectedOrigin) return false;
  try {
    const actual = new URL(origin);
    const expected = new URL(expectedOrigin);
    return (actual.protocol === "https:" || actual.protocol === "http:") &&
      actual.origin === expected.origin &&
      origin === actual.origin && expectedOrigin === expected.origin;
  } catch { return false; }
}

export interface AuthTokens { accessToken: string; refreshToken: string; expiresAt: string; mustChangePassword?: boolean }
export function parseAuthTokens(value: unknown): AuthTokens | null {
  if (!value || typeof value !== "object") return null;
  const token = value as Record<string, unknown>;
  if (typeof token.accessToken !== "string" || !token.accessToken ||
      typeof token.refreshToken !== "string" || !token.refreshToken ||
      typeof token.expiresAt !== "string" || !Number.isFinite(Date.parse(token.expiresAt)) ||
      Date.parse(token.expiresAt) <= Date.now()) return null;
  return {
    accessToken: token.accessToken,
    refreshToken: token.refreshToken,
    expiresAt: token.expiresAt,
    mustChangePassword: token.mustChangePassword === true,
  };
}
