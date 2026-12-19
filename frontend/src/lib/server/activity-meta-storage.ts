import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Activity } from "@/types/domain";
import { withMetadataLock } from "@/lib/deletion-metadata";

function metaDir(): string {
  return process.env.UPLOAD_DIR || path.join(process.cwd(), ".uploads", "activity-covers");
}

function cancelReasonsPath(): string {
  return path.join(metaDir(), "activity-cancel-reasons.json");
}

async function readCancelReasonIndex(): Promise<Record<string, string>> {
  try {
    const raw = await readFile(cancelReasonsPath(), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export async function saveCancelReason(activityId: string, reason: string): Promise<void> {
  const clean = reason.trim();
  if (!clean) return;
  try {
    const dir = metaDir();
    await mkdir(dir, { recursive: true });
    await withMetadataLock(cancelReasonsPath(), async () => {
      const index = await readCancelReasonIndex();
      index[activityId.toLowerCase()] = clean;
      await writeFile(cancelReasonsPath(), JSON.stringify(index, null, 2), "utf8");
    });
  } catch {
    // Non-fatal metadata write failure; status update already persisted in backend.
  }
}

export async function attachCancelReason(activity: Activity): Promise<Activity> {
  if (activity.status !== "cancelled") return activity;
  const index = await readCancelReasonIndex();
  const reason = index[activity.id.toLowerCase()];
  return reason ? { ...activity, cancelReason: reason } : activity;
}

export async function attachCancelReasons(items: Activity[]): Promise<Activity[]> {
  if (!items.some((item) => item.status === "cancelled")) return items;
  const index = await readCancelReasonIndex();
  return items.map((item) => {
    if (item.status !== "cancelled") return item;
    const reason = index[item.id.toLowerCase()];
    return reason ? { ...item, cancelReason: reason } : item;
  });
}
