import { OrganizerAttendance } from "@/components/organizer-attendance";
import { loadOrganizerAttendanceWorkspace } from "@/lib/server/attendance";
import { isApiMode, requireRole } from "@/lib/server/session";

export default async function OrganizerAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string; activityPage?: string; activitySearch?: string }>;
}) {
  await requireRole("organizer");
  const api = isApiMode();
  if (!api) {
    return <OrganizerAttendance />;
  }

  const params = await searchParams;
  const workspace = await loadOrganizerAttendanceWorkspace(params);

  return (
    <OrganizerAttendance
      apiMode
      apiActivities={workspace.activityOptions}
      apiSelectedId={workspace.selectedActivity?.id}
      apiRegistrations={workspace.registrations}
    />
  );
}
