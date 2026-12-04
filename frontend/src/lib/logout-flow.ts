import { parseAuthTokens } from "./auth-contract.ts";

interface LogoutBackend {
  logout(accessToken: string, refreshToken: string): Promise<void>;
  refresh(refreshToken: string): Promise<unknown>;
}

/** Revokes the currently held refresh token; never persists a rotated pair. */
export async function revokeCurrentRefresh(accessToken: string | null, refreshToken: string | null, backend: LogoutBackend): Promise<boolean> {
  if (!refreshToken) return false;
  if (accessToken) {
    try { await backend.logout(accessToken, refreshToken); return true; }
    catch (error) {
      if (!error || typeof error !== "object" || !("status" in error) || error.status !== 401) return false;
    }
  }
  try {
    const rotated = parseAuthTokens(await backend.refresh(refreshToken));
    if (!rotated) return false;
    await backend.logout(rotated.accessToken, rotated.refreshToken);
    return true;
  } catch { return false; }
}
