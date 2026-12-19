import "server-only";
import { backendUrl } from "@/lib/foundation";
import { BackendError, parseBackendFile, parseBackendJson, parseBackendNoContent, parseBackendPdf } from "@/lib/api-response";

export { BackendError } from "@/lib/api-response";

async function requestBackend(path: string, accessToken?: string, init?: RequestInit): Promise<Response> {
  const base = process.env.DOTNET_API_URL;
  if (!base) throw new BackendError(503, "Chưa cấu hình DOTNET_API_URL.");
  const headers = new Headers(init?.headers);
  headers.delete("Authorization");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  try {
    return await fetch(backendUrl(base, path), {
      ...init, headers, cache: "no-store", credentials: "omit", redirect: "error",
    });
  } catch {
    throw new BackendError(503, "Không thể kết nối backend.");
  }
}

export async function fetchBackendJson<T>(path: string, accessToken?: string, init?: RequestInit): Promise<T> {
  return parseBackendJson<T>(await requestBackend(path, accessToken, init));
}

export async function fetchBackendNoContent(path: string, accessToken?: string, init?: RequestInit, expectedStatus?: number): Promise<void> {
  return parseBackendNoContent(await requestBackend(path, accessToken, init), expectedStatus);
}

export async function fetchBackendFile(path: string, accessToken?: string, init?: RequestInit) {
  return parseBackendFile(await requestBackend(path, accessToken, init));
}

export async function fetchBackendPdf(path: string, accessToken: string): Promise<ArrayBuffer> {
  return parseBackendPdf(await requestBackend(path, accessToken, { headers: { Accept: "application/pdf" } }));
}
