import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

const SAFE_COVER = /^\/api\/uploads\/activity-cover\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/i;
const queues = new Map<string, Promise<unknown>>();
export async function withMetadataLock<T>(file: string, callback: () => Promise<T>): Promise<T> {
  const predecessor = queues.get(file) ?? Promise.resolve();
  const next = predecessor.catch(() => undefined).then(callback);
  queues.set(file, next);
  try { return await next; } finally { if (queues.get(file) === next) queues.delete(file); }
}
async function readStrict(file: string): Promise<Record<string, string> | null> {
  let raw: string;
  try { raw = await readFile(file, "utf8"); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
    !Object.entries(parsed).every(([key, value]) => key !== "__proto__" && typeof value === "string")) throw new Error("Invalid metadata index");
  return parsed as Record<string, string>;
}
async function writeAtomic(file: string, index: Record<string, string>) {
  const temp = `${file}.${randomUUID()}.tmp`;
  try { await writeFile(temp, JSON.stringify(index, null, 2), { flag: "wx" }); await rename(temp, file); }
  catch (error) { await unlink(temp).catch(() => undefined); throw error; }
}
async function removeEntry(file: string, id: string): Promise<{ oldValue?: string; remaining?: Record<string, string> }> {
  return withMetadataLock(file, async () => {
    const index = await readStrict(file);
    if (!index || !Object.hasOwn(index, id)) return {};
    const oldValue = index[id];
    delete index[id];
    await writeAtomic(file, index);
    return { oldValue, remaining: index };
  });
}
/** Called only after the backend has acknowledged a confirmed DELETE. Warnings do not undo it. */
export async function removeIndexedActivityMetadata(dir: string, activityId: string): Promise<string[]> {
  const warnings: string[] = [];
  try { await removeEntry(path.join(dir, "activity-cancel-reasons.json"), activityId.toLowerCase()); }
  catch { warnings.push("Không thể dọn lý do hủy cục bộ."); }
  try {
    const cover = await removeEntry(path.join(dir, "covers.json"), activityId.toLowerCase());
    const match = cover.oldValue?.match(SAFE_COVER);
    if (match && cover.remaining && !Object.values(cover.remaining).includes(cover.oldValue!)) {
      try { await unlink(path.join(dir, match[1])); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") warnings.push("Không thể xóa ảnh bìa cục bộ."); }
    }
  } catch { warnings.push("Không thể dọn chỉ mục ảnh bìa cục bộ."); }
  return warnings;
}
