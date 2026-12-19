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

export async function parseBackendNoContent(response: Response, expectedStatus?: number): Promise<void> {
  await ensureSuccess(response);
  if (expectedStatus !== undefined && response.status !== expectedStatus) {
    throw new BackendError(502, "Backend trả trạng thái không hợp lệ.");
  }
}

export async function parseBackendPdf(response: Response, maximumBytes = 5 * 1024 * 1024): Promise<ArrayBuffer> {
  await ensureSuccess(response);
  if (response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/pdf")
    throw new BackendError(502, "Backend không trả PDF hợp lệ.");
  const declaredLength = response.headers.get("content-length");
  if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maximumBytes))
    throw new BackendError(502, "PDF từ backend vượt giới hạn kích thước.");
  if (!response.body) throw new BackendError(502, "PDF từ backend bị rỗng.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        await reader.cancel();
        throw new BackendError(502, "PDF từ backend vượt giới hạn kích thước.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total < 4) throw new BackendError(502, "PDF từ backend bị rỗng.");
  const bytes = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (bytes[0] !== 37 || bytes[1] !== 80 || bytes[2] !== 68 || bytes[3] !== 70)
    throw new BackendError(502, "PDF từ backend không hợp lệ.");
  return bytes.buffer;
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
