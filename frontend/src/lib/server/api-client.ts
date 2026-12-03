import "server-only";
import { backendUrl } from "@/lib/foundation";
import type { ProblemDetails } from "@/types/domain";

export class BackendError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}
export async function fetchBackendJson<T>(path: string, accessToken: string, init?: RequestInit): Promise<T> {
  const base = process.env.DOTNET_API_URL;
  if (!base) throw new BackendError(503, "Chưa cấu hình DOTNET_API_URL.");
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("Accept", "application/json");
  const response = await fetch(backendUrl(base, path), { ...init, headers, cache: "no-store" });
  if (!response.ok) {
    const problem = await response.json().catch(() => ({})) as ProblemDetails;
    throw new BackendError(response.status, problem.title ?? "Không thể xử lý yêu cầu.");
  }
  return response.json() as Promise<T>;
}
