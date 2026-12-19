import { StudentQrAttendance, type ApprovedCheckInActivity } from "@/components/student-qr";
import { activityDetailPath } from "@/lib/activity-query";
import { myRegistrationsPath } from "@/lib/attendance-contract";
import { isValidGuid } from "@/lib/attendance-rules";
import { fetchBackendJson } from "@/lib/server/api-client";
import { readCoverMap } from "@/lib/server/cover-storage";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import type { Activity, Registration } from "@/types/domain";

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

  if (!api) {
    return <StudentQrAttendance apiMode={false} approvedActivities={[]} defaultActivityId={requestedActivity} />;
  }

  const token = (await getAccessToken()) ?? "";
  const [registrations, coverMap] = await Promise.all([
    fetchBackendJson<Registration[]>(myRegistrationsPath(), token),
    readCoverMap(),
  ]);

  const approvedRegs = registrations.filter((reg) => reg.status === "approved");
  const details = await Promise.allSettled(
    approvedRegs.map((reg) => fetchBackendJson<Activity>(activityDetailPath(reg.activityId), token)),
  );

  const approvedActivities: ApprovedCheckInActivity[] = approvedRegs.map((reg, index) => {
    const detail = details[index]?.status === "fulfilled" ? details[index].value : null;
    const coverImageUrl = coverMap[reg.activityId.toLowerCase()] ?? detail?.coverImageUrl ?? null;
    return {
      id: reg.activityId,
      title: detail?.title ?? reg.activityTitle,
      organizationName: detail?.organizationName ?? "Ban tổ chức đơn vị",
      location: detail?.location ?? "Theo thông báo của Ban tổ chức",
      startsAt: detail?.startsAt ?? reg.createdAt,
      endsAt: detail?.endsAt ?? reg.createdAt,
      status: detail?.status ?? "open",
      coverImageUrl,
      attendanceStatus: reg.attendanceStatus,
      checkedInAt: reg.checkedInAt,
    };
  });

  return (
    <StudentQrAttendance
      apiMode={api}
      approvedActivities={approvedActivities}
      defaultActivityId={requestedActivity}
    />
  );
}
