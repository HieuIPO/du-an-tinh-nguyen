import { OrganizerAttendance } from "@/components/organizer-attendance";
import { AdminDataUnavailable } from "@/components/admin-data-unavailable";
import { filterAttendanceReadyActivities } from "@/lib/organizer-pipeline";
import { loadOrganizerAttendanceWorkspace } from "@/lib/server/attendance";
import { isApiMode, requireRole } from "@/lib/server/session";

export default async function OrganizerAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{
    activity?: string;
    activityPage?: string;
    activitySearch?: string;
    showCompleted?: string;
  }>;
}) {
  await requireRole("organizer");
  const api = isApiMode();
  if (!api) {
    return <AdminDataUnavailable title="Điểm danh & kết quả" />;
  }

  const params = await searchParams;
  const showCompleted = params.showCompleted === "1";
  let workspace = await loadOrganizerAttendanceWorkspace(params);

  const completedCount = workspace.activityOptions.filter(
    (item) => item.status === "completed",
  ).length;
  const eligibleOptions = filterAttendanceReadyActivities(
    workspace.activityOptions,
    workspace.serverNowMs,
    showCompleted,
  );

  const selectedInEligible = Boolean(
    workspace.selectedActivity &&
      eligibleOptions.some((item) => item.id === workspace.selectedActivity?.id),
  );

  if (!selectedInEligible && eligibleOptions.length > 0) {
    workspace = await loadOrganizerAttendanceWorkspace({
      ...params,
      activity: eligibleOptions[0].id,
    });
  }

  const activeSelection = selectedInEligible
    ? workspace.selectedActivity
    : eligibleOptions.length > 0
      ? workspace.selectedActivity
      : null;

  const selectedId = activeSelection?.id ?? "empty";

  return (
    <OrganizerAttendance
      key={`${selectedId}-${showCompleted ? "all" : "active"}`}
      apiMode
      apiActivities={eligibleOptions}
      apiSelectedId={activeSelection?.id}
      apiRegistrations={activeSelection ? workspace.registrations : []}
      apiSessions={activeSelection ? workspace.sessions : []}
      apiLoadError={activeSelection ? workspace.loadError : ""}
      showCompleted={showCompleted}
      completedCount={completedCount}
    />
  );
}
