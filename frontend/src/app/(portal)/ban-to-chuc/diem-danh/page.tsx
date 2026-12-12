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
  let workspace = await loadOrganizerAttendanceWorkspace(params);

  if (!params.activity && !workspace.selectedActivity && workspace.activityOptions.length > 0) {
    const preferred =
      workspace.activityOptions.find((item) => item.status === "open") ??
      workspace.activityOptions[0];
    workspace = await loadOrganizerAttendanceWorkspace({
      ...params,
      activity: preferred.id,
    });
  }

  const selectedId = workspace.selectedActivity?.id ?? workspace.activityOptions[0]?.id ?? "empty";

  return (
    <OrganizerAttendance
      key={selectedId}
      apiMode
      apiActivities={workspace.activityOptions}
      apiSelectedId={workspace.selectedActivity?.id}
      apiRegistrations={workspace.registrations}
      apiSessions={workspace.sessions}
      apiLoadError={workspace.loadError}
    />
  );
}
