import { activityDetailPath } from "./activity-query.ts";
import type { ActivityStatus } from "../types/domain";

export interface ActivityDeletionCheck {
  activityId: string;
  title: string;
  canDelete: boolean;
  registrationCount: number;
  sessionCount: number;
  auditCount: number;
  feedbackCount: number;
  notificationCount: number;
  recordedHoursCount: number;
  blockers: string[];
}
const countKeys = ["registrationCount", "sessionCount", "auditCount", "feedbackCount", "notificationCount", "recordedHoursCount"] as const;
export function activityDeletionCheckPath(id: string): string {
  return `${activityDetailPath(id)}/deletion-check`;
}
export function parseDeletionCheck(value: unknown, id: string): ActivityDeletionCheck | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.activityId !== id || typeof v.title !== "string" || !v.title.trim() || typeof v.canDelete !== "boolean" ||
    !Array.isArray(v.blockers) || !v.blockers.every((blocker) => typeof blocker === "string" && !!blocker.trim()) ||
    countKeys.some((key) => !Number.isSafeInteger(v[key]) || (v[key] as number) < 0)) return null;
  return v as unknown as ActivityDeletionCheck;
}
export function canConfirmDeletion(check: ActivityDeletionCheck | null, status: ActivityStatus): boolean {
  return !!check && (status === "draft" || status === "cancelled") && check.canDelete && check.blockers.length === 0 &&
    countKeys.every((key) => check[key] === 0);
}
