import { notFound } from "next/navigation";
import { ActivityEditor } from "@/components/activity-editor";
import { AdminDataUnavailable } from "@/components/admin-data-unavailable";
import { activityById } from "@/lib/server/activities";
import { isApiMode, requireRole } from "@/lib/server/session";

export default async function EditActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; coverError?: string }>;
}) {
  await requireRole("organizer");
  const { id } = await params;
  const query = await searchParams;
  const api = isApiMode();
  if (!api) return <AdminDataUnavailable title="Chỉnh sửa hoạt động" />;
  const activity = await activityById(id, "organizer");
  if (!activity || activity.isOwnerOrganization !== true) notFound();
  const initialNotice = query.created === "1"
    ? query.coverError === "1"
      ? { type: "error" as const, text: "Đã tạo hoạt động thành công, nhưng không thể tải ảnh bìa lên. Bạn có thể tải lại ảnh bên dưới." }
      : { type: "success" as const, text: "Tạo hoạt động thành công." }
    : null;
  return <ActivityEditor activity={activity} apiMode={api} initialNotice={initialNotice} />;
}
