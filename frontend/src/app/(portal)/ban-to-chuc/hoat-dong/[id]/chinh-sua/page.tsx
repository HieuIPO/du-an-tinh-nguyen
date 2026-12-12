import { notFound } from "next/navigation";
import { ActivityEditor } from "@/components/activity-editor";
import { activities, demoUsers } from "@/data/mock";

export default async function EditActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const activity = activities.find(item => item.id === id && item.organizationName === demoUsers.organizer.organizationName);
  if (!activity) notFound();
  return <ActivityEditor activity={activity} />;
}
