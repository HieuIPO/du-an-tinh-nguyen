import { ActivityEditor } from "@/components/activity-editor";
import { AdminDataUnavailable } from "@/components/admin-data-unavailable";
import { activityById } from "@/lib/server/activities";
import { isApiMode, requireRole } from "@/lib/server/session";

export default async function CreateActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ clone?: string }>;
}) {
  await requireRole("organizer");
  const api = isApiMode();
  if (!api) return <AdminDataUnavailable title="Tạo hoạt động" />;
  const params = await searchParams;
  let template = undefined;

  if (api && typeof params.clone === "string" && params.clone.trim()) {
    try {
      template = (await activityById(params.clone.trim(), "organizer")) ?? undefined;
    } catch {
      template = undefined;
    }
  }

  return <ActivityEditor apiMode={api} template={template} />;
}
