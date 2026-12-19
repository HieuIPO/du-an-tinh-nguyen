import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Activity } from "@/types/domain";
import { withMetadataLock } from "@/lib/deletion-metadata";

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const SAFE_FILE_RE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

function uploadDir() {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), ".uploads", "activity-covers");
}

function indexPath() {
  return path.join(uploadDir(), "covers.json");
}

function detectImageType(buf: Buffer): { ext: "jpg" | "png" | "webp"; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function validateCoverFile(
  file: File,
): Promise<{ ok: true; buffer: Buffer; ext: "jpg" | "png" | "webp" } | { ok: false; error: string }> {
  if (file.size <= 0) {
    return { ok: false, error: "Tệp ảnh bìa không hợp lệ." };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "Ảnh bìa vượt quá giới hạn 3 MB." };
  }
  if (file.type && !ALLOWED_TYPES.has(file.type)) {
    return { ok: false, error: "Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP." };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(buffer);
  if (!detected) {
    return { ok: false, error: "Nội dung tệp không phải ảnh JPG, PNG hoặc WebP hợp lệ." };
  }
  return { ok: true, buffer, ext: detected.ext };
}

async function readIndex(): Promise<Record<string, string>> {
  try {
    const raw = await readFile(indexPath(), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export async function saveCoverImage(
  activityId: string,
  file: File,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const checked = await validateCoverFile(file);
  if (!checked.ok) return checked;

  const dir = uploadDir();
  await mkdir(dir, { recursive: true });
  const filename = `${randomUUID()}.${checked.ext}`;
  await writeFile(path.join(dir, filename), checked.buffer);

  const url = `/api/uploads/activity-cover/${filename}`;
  await withMetadataLock(indexPath(), async () => {
    const index = await readIndex();
    index[activityId.toLowerCase()] = url;
    await writeFile(indexPath(), JSON.stringify(index, null, 2), "utf8");
  });
  return { ok: true, url };
}

export async function readCoverMap(): Promise<Record<string, string>> {
  return readIndex();
}

export async function attachCover(activity: Activity): Promise<Activity> {
  const index = await readIndex();
  const url = index[activity.id.toLowerCase()];
  return url ? { ...activity, coverImageUrl: url } : activity;
}

export async function attachCovers(items: Activity[]): Promise<Activity[]> {
  if (items.length === 0) return items;
  const index = await readIndex();
  return items.map((item) => {
    const url = index[item.id.toLowerCase()];
    return url ? { ...item, coverImageUrl: url } : item;
  });
}

export async function readCoverFile(
  filename: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  if (!SAFE_FILE_RE.test(filename)) return null;
  try {
    const buffer = await readFile(path.join(uploadDir(), filename));
    const ext = filename.split(".").pop();
    const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return { buffer, mime };
  } catch {
    return null;
  }
}
