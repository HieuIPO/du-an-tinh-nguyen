import { notFound } from "next/navigation";
import { ActivityEditor } from "@/components/activity-editor";
import { activities, demoUsers } from "@/data/mock";
import { activityById } from "@/lib/server/activities";
import { isApiMode, requireRole } from "@/lib/server/session";

export default async function EditActivityPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("organizer");
  const { id } = await params;
  const api = isApiMode();
  const activity = api
    ? await activityById(id, "organizer")
    : activities.find(item => item.id === id && item.organizationName === demoUsers.organizer.organizationName) ?? null;
  if (!activity) notFound();
  return <ActivityEditor activity={activity} apiMode={api} />;
}
