import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityManagementForm, ActivityStatusControls } from "@/components/activity-management-form";
import { activityDetailPath } from "@/lib/activity-query";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import type { Activity } from "@/types/domain";

type Detail = Activity & { isOwnerOrganization: boolean };
export default async function EditActivity({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("organizer");
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  if (isDemoMode()) return <><div className="page-heading"><h1>Hoạt động mẫu</h1><Link href="/ban-to-chuc/hoat-dong">← Về danh sách</Link></div><section className="panel">Bản mẫu chỉ xem, không lưu thay đổi.</section></>;
  let activity: Detail;
  try { activity = await fetchBackendJson<Detail>(activityDetailPath(id), (await getAccessToken()) ?? ""); }
  catch (error) { if (error instanceof BackendError && (error.status === 403 || error.status === 404)) notFound(); throw error; }
  if (!activity.isOwnerOrganization) notFound();
  return <><div className="page-heading"><p className="eyebrow">BAN TỔ CHỨC</p><h1>{activity.title}</h1><Link href="/ban-to-chuc/hoat-dong">← Về danh sách</Link></div>{activity.status === "completed" || activity.status === "cancelled" ? <section className="panel">Hoạt động đã hoàn thành hoặc hủy, không thể chỉnh sửa.</section> : <><ActivityManagementForm activity={activity} /><ActivityStatusControls activity={activity} /></>}</>;
}
