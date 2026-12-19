import { isValidGuid } from "./report-contract.ts";

function guid(value: string): string {
  if (!isValidGuid(value)) throw new Error("Mã giấy hoặc đơn đăng ký không hợp lệ.");
  return value;
}

export function certificateIssuePath(registrationId: string): string {
  return `/api/v1/registrations/${guid(registrationId)}/certificate`;
}

export function certificateFilePath(certificateId: string): string {
  return `/api/v1/certificates/${guid(certificateId)}/file`;
}

export function certificateDownloadName(certificateId: string): string {
  return `giay-xac-nhan-${guid(certificateId)}.pdf`;
}

export function certificateIssueBffPath(registrationId: string): string {
  return `/api/registrations/${guid(registrationId)}/certificate`;
}

export function certificateFileBffPath(certificateId: string): string {
  return `/api/certificates/${guid(certificateId)}/file`;
}

export function certificateAnchorPath(certificateId: string): string {
  return `/api/v1/certificates/${guid(certificateId)}/anchor`;
}

export function certificateAnchorBffPath(certificateId: string): string {
  return `/api/certificates/${guid(certificateId)}/anchor`;
}

export function normalizeSha256Hex(raw: string): string | null {
  const clean = raw.trim().toLowerCase().replace(/^0x/, "");
  return /^[a-f0-9]{64}$/.test(clean) ? clean : null;
}

export function certificateVerifyPath(certificateId: string, sha256?: string): string {
  const base = `/api/v1/certificates/${guid(certificateId)}/verify`;
  if (!sha256) return base;
  const normalized = normalizeSha256Hex(sha256);
  if (!normalized) throw new Error("Mã SHA-256 không hợp lệ.");
  return `${base}?sha256=${normalized}`;
}

export function certificateVerifyBffPath(certificateId: string, sha256?: string): string {
  const base = `/api/certificates/${guid(certificateId)}/verify`;
  if (!sha256) return base;
  const normalized = normalizeSha256Hex(sha256);
  if (!normalized) throw new Error("Mã SHA-256 không hợp lệ.");
  return `${base}?sha256=${normalized}`;
}

export function eligibleForCertificate(demo: boolean, attendanceStatus: string, recordedHours: number): boolean {
  return !demo && attendanceStatus === "present" && Number.isFinite(recordedHours) && recordedHours > 0;
}

export function certificateAccessStatus(demo: boolean, apiMode: boolean, role: string | null): number | null {
  if (demo) return 403;
  if (!apiMode) return 503;
  if (!role) return 401;
  if (role !== "student" && role !== "organizer") return 403;
  return null;
}

export function isCertificateMetadata(value: unknown): value is { id: string; version: number; sha256: string } {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === "string" && isValidGuid(candidate.id) && candidate.version === 1 &&
    typeof candidate.sha256 === "string" && /^[a-f0-9]{64}$/.test(candidate.sha256);
}
