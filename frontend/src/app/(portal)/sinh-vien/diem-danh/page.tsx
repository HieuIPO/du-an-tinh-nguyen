import { StudentQrAttendance } from "@/components/student-qr";
import { myRegistrationsPath } from "@/lib/attendance-contract";
import { isValidGuid } from "@/lib/attendance-rules";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import type { Registration } from "@/types/domain";

export default async function StudentCheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string }>;
}) {
  await requireRole("student");
  const api = isApiMode();
  const params = await searchParams;
  const requestedActivity =
    typeof params.activity === "string" && isValidGuid(params.activity) ? params.activity : "";

  const registrations = api
    ? await fetchBackendJson<Registration[]>(myRegistrationsPath(), (await getAccessToken()) ?? "")
    : [];
  const approvedActivities = registrations
    .filter((reg) => reg.status === "approved")
    .map((reg) => ({ id: reg.activityId, title: reg.activityTitle }));

  return (
    <StudentQrAttendance
      apiMode={api}
      approvedActivities={approvedActivities}
      defaultActivityId={requestedActivity}
    />
  );
}
