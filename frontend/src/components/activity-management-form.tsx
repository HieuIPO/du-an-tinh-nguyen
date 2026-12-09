"use client";

import { useActionState } from "react";
import { changeActivityStatus, saveActivity, type ActivityActionResult } from "@/app/(portal)/activity-management-actions";
import { allowedActivityTransitions, localDateTimeInVietnam } from "@/lib/activity-input";
import type { Activity, ActivityStatus } from "@/types/domain";

const initial: ActivityActionResult = { error: "", success: "" };
const labels: Record<ActivityStatus, string> = { draft: "Bản nháp", open: "Mở đăng ký", closed: "Đóng đăng ký", cancelled: "Đã hủy", completed: "Đã hoàn thành" };

export function ActivityManagementForm({ activity }: { activity?: Activity }) {
  const [result, action, pending] = useActionState(saveActivity.bind(null, activity?.id ?? null), initial);
  return <form action={action} className="panel form-stack">
    <h2>{activity ? "Chỉnh sửa hoạt động" : "Tạo hoạt động"}</h2>
    <label>Tiêu đề<input name="title" required minLength={3} maxLength={200} defaultValue={activity?.title} /></label>
    <label>Mô tả<textarea name="description" maxLength={4000} defaultValue={activity?.description} /></label>
    <label>Danh mục<input name="category" required maxLength={100} defaultValue={activity?.category} /></label>
    <label>Địa điểm<input name="location" required maxLength={300} defaultValue={activity?.location} /></label>
    <label>Thời gian bắt đầu (giờ Việt Nam)<input name="startsAt" type="datetime-local" required defaultValue={activity && localDateTimeInVietnam(activity.startsAt)} /></label>
    <label>Thời gian kết thúc (giờ Việt Nam)<input name="endsAt" type="datetime-local" required defaultValue={activity && localDateTimeInVietnam(activity.endsAt)} /></label>
    <label>Hạn đăng ký (giờ Việt Nam)<input name="registrationDeadline" type="datetime-local" required defaultValue={activity && localDateTimeInVietnam(activity.registrationDeadline)} /></label>
    <label>Sức chứa<input name="capacity" type="number" min={1} max={10000} step={1} required defaultValue={activity?.capacity} /></label>
    <label>Số giờ dự kiến<input name="expectedHours" type="number" min="0.01" max={999.99} step="any" required defaultValue={activity?.expectedHours} /></label>
    {!activity && <label>Trạng thái ban đầu<select name="status" defaultValue="draft"><option value="draft">Bản nháp</option><option value="open">Mở đăng ký</option></select></label>}
    {result.error && <p role="alert" className="notice">{result.error}</p>}{result.success && <p role="status">{result.success}</p>}
    <button type="submit" className="button button-primary" disabled={pending}>{pending ? "Đang lưu…" : activity ? "Lưu thay đổi" : "Tạo hoạt động"}</button>
  </form>;
}

function StatusControl({ id, current, target }: { id: string; current: ActivityStatus; target: ActivityStatus }) {
  const [result, action, pending] = useActionState(changeActivityStatus.bind(null, id, current, target), initial);
  return <form action={action}><button type="submit" className="button button-secondary" disabled={pending}>{pending ? "Đang cập nhật…" : labels[target]}</button>{result.error && <p role="alert" className="notice">{result.error}</p>}{result.success && <p role="status">{result.success}</p>}</form>;
}
export function ActivityStatusControls({ activity }: { activity: Activity }) {
  const targets = allowedActivityTransitions(activity.status);
  return targets.length ? <section className="panel"><h2>Trạng thái: {labels[activity.status]}</h2><p className="form-note">Hoàn thành hoạt động cần dùng quy trình chốt giờ, không đổi trạng thái trực tiếp.</p><div className="decision-actions">{targets.map(target => <StatusControl key={target} id={activity.id} current={activity.status} target={target} />)}</div></section> : null;
}
