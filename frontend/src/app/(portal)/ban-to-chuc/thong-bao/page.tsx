import { OrganizerNotices } from "@/components/organizer-notices";
import { requireRole } from "@/lib/server/session";

export default async function OrganizerNoticesPage() {
  await requireRole("organizer");
  return <OrganizerNotices />;
}
