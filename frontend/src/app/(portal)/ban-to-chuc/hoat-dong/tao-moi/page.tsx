import { ActivityEditor } from "@/components/activity-editor";
import { isApiMode, requireRole } from "@/lib/server/session";

export default async function CreateActivityPage() {
  await requireRole("organizer");
  return <ActivityEditor apiMode={isApiMode()} />;
}
