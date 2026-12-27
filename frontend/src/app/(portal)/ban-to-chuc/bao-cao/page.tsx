import { OrganizerReports } from "@/components/organizer-reports";
import { AdminDataUnavailable } from "@/components/admin-data-unavailable";
import { filterReportEligibleActivities } from "@/lib/organizer-pipeline";
import { listActivities } from "@/lib/server/activities";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getOrganizerActivityReport } from "@/lib/server/report-service";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import { registrationListPath } from "@/lib/workflow-path";
import type { Registration } from "@/types/domain";

export default async function OrganizerReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string | string[] }>;
}) {
  await requireRole("organizer");
  const api = isApiMode();
  if (!api) {
    return <AdminDataUnavailable title="Báo cáo & Excel" />;
  }

  const params = await searchParams;
  const activitiesResult = await listActivities("organizer", { page: 1, pageSize: 50 });
  const eligibleActivities = filterReportEligibleActivities(activitiesResult.items);
  const selectedId =
    typeof params.activity === "string" && eligibleActivities.some((a) => a.id === params.activity)
      ? params.activity
      : eligibleActivities[0]?.id ?? "";

  if (!selectedId) {
    return (
      <OrganizerReports
        key="empty"
        apiMode
        apiActivities={[]}
        apiSelectedId=""
        apiStats={{ approved: 0, attended: 0, totalHours: 0 }}
        apiRows={[]}
      />
    );
  }

  const token = (await getAccessToken()) ?? "";
  const [detail, registrations] = await Promise.all([
    getOrganizerActivityReport(selectedId),
    fetchBackendJson<Registration[]>(registrationListPath(selectedId), token).catch(() => null),
  ]);
  if (!detail.report || !registrations) {
    return <section className="panel" role="alert" style={{ padding: "28px 24px" }}>Không thể tải báo cáo hoặc danh sách sinh viên từ hệ thống. Vui lòng thử lại sau.</section>;
  }
  const report = detail.report;

  const apiRows = registrations
    .filter((r) => r.status === "approved")
    .map((r) => ({
      registrationId: r.id,
      certificateId: r.certificateId ?? null,
      certificateAnchorStatus: r.certificateAnchorStatus ?? null,
      name: r.studentName,
      code: r.studentCode ?? r.studentId.slice(0, 8),
      qrScanned: Boolean(r.checkedInAt),
      confirmedHours: r.recordedHours,
      confirmed: r.attendanceStatus === "present",
    }));

  return (
    <OrganizerReports
      key={selectedId}
      apiMode
      apiActivities={eligibleActivities}
      apiSelectedId={selectedId}
      apiStats={{ approved: report.approvedCount, attended: report.presentCount, totalHours: report.totalHours }}
      apiRows={apiRows}
    />
  );
}
