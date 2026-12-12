import { activityDetailPath } from "./activity-query.ts";
import type { ActivityStatus } from "../types/domain.ts";

const offsetMs = 7 * 60 * 60 * 1000;
export function vietnamDateTimeToIso(input: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input)) return null;
  const instant = new Date(`${input}:00+07:00`);
  if (!Number.isFinite(instant.getTime()) || localDateTimeInVietnam(instant.toISOString()) !== input) return null;
  return instant.toISOString();
}
export function localDateTimeInVietnam(iso: string): string {
  const instant = new Date(iso);
  if (!Number.isFinite(instant.getTime())) return "";
  return new Date(instant.getTime() + offsetMs).toISOString().slice(0, 16);
}
export interface ActivityInput { title: string; description: string; category: string; location: string; startsAt: string; endsAt: string; registrationDeadline: string; capacity: number; expectedHours: number }
export type ActivityInputResult = { ok: true; value: ActivityInput } | { ok: false; error: string };
export function parseActivityInput(form: FormData): ActivityInputResult {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const title = text("title"), description = text("description"), category = text("category"), location = text("location");
  if (title.length < 3 || title.length > 200) return { ok: false, error: "Tiêu đề phải dài từ 3 đến 200 ký tự." };
  if (description.length > 4000) return { ok: false, error: "Mô tả tối đa 4000 ký tự." };
  if (!category || category.length > 100) return { ok: false, error: "Danh mục phải dài từ 1 đến 100 ký tự." };
  if (!location || location.length > 300) return { ok: false, error: "Địa điểm phải dài từ 1 đến 300 ký tự." };
  const capacityText = text("capacity"), hoursText = text("expectedHours");
  const capacity = Number(capacityText), expectedHours = Number(hoursText);
  if (!/^\d+$/.test(capacityText) || !Number.isSafeInteger(capacity) || capacity < 1 || capacity > 10000) return { ok: false, error: "Sức chứa phải từ 1 đến 10000." };
  if (!/^\d+(\.\d+)?$/.test(hoursText) || !Number.isFinite(expectedHours) || expectedHours <= 0 || expectedHours > 999.99) return { ok: false, error: "Số giờ phải lớn hơn 0 và không vượt quá 999,99." };
  const startsAt = vietnamDateTimeToIso(text("startsAt")), endsAt = vietnamDateTimeToIso(text("endsAt")), registrationDeadline = vietnamDateTimeToIso(text("registrationDeadline"));
  if (!startsAt || !endsAt || !registrationDeadline) return { ok: false, error: "Ngày giờ không hợp lệ (múi giờ Việt Nam)." };
  if (endsAt <= startsAt) return { ok: false, error: "Thời gian kết thúc phải sau khi bắt đầu." };
  if (registrationDeadline > endsAt) return { ok: false, error: "Hạn đăng ký không được sau khi kết thúc." };
  return { ok: true, value: { title, description, category, location, startsAt, endsAt, registrationDeadline, capacity, expectedHours } };
}
export function allowedActivityTransitions(status: ActivityStatus): Array<"open" | "closed" | "cancelled"> {
  switch (status) { case "draft": return ["open", "closed", "cancelled"]; case "open": return ["closed", "cancelled"]; case "closed": return ["open", "cancelled"]; default: return []; }
}
export function activityStatusPath(id: string) { return `${activityDetailPath(id)}/status`; }
