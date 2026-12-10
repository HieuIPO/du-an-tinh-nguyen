import type { ProblemDetails } from "../types/domain";

export class BackendError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = "BackendError";
  }
}

async function ensureSuccess(response: Response): Promise<void> {
  if (response.ok) return;
  let title: unknown;
  if (response.headers.get("content-type")?.includes("application/json") || response.headers.get("content-type")?.includes("application/problem+json")) {
    const problem = await response.json().catch(() => null) as ProblemDetails | null;
    title = problem?.title;
  }
  const message = typeof title === "string" && title.length <= 200 && title.trim()
    ? title : "Không thể xử lý yêu cầu.";
  throw new BackendError(response.status, message);
}

export async function parseBackendJson<T>(response: Response): Promise<T> {
  await ensureSuccess(response);
  if (response.status === 204) throw new BackendError(502, "Backend không trả dữ liệu JSON.");
  try {
    return await response.json() as T;
  } catch {
    throw new BackendError(502, "Backend trả dữ liệu JSON không hợp lệ.");
  }
}

export async function parseBackendNoContent(response: Response): Promise<void> {
  await ensureSuccess(response);
}

export interface BackendFile { bytes: ArrayBuffer; filename: string; contentType: string }
export async function parseBackendFile(response: Response): Promise<BackendFile> {
  await ensureSuccess(response);
  const disposition = response.headers.get("content-disposition") ?? "";
  const match = disposition.match(/(?:^|;)\s*filename="?([A-Za-z0-9._-]+\.xlsx)"?(?:;|$)/i);
  const filename = match?.[1] && !match[1].startsWith(".") ? match[1] : "bao-cao.xlsx";
  return {
    bytes: await response.arrayBuffer(),
    filename,
    contentType: response.headers.get("content-type") ?? "application/octet-stream",
  };
}
