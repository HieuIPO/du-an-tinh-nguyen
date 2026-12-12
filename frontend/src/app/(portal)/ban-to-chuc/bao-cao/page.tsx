import { OrganizerReports } from "@/components/organizer-reports";
import { listActivities } from "@/lib/server/activities";
import { getOrganizerActivityReport } from "@/lib/server/report-service";
import { isApiMode, requireRole } from "@/lib/server/session";

export default async function OrganizerReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string | string[] }>;
}) {
  await requireRole("organizer");
  const api = isApiMode();
  if (!api) {
    return <OrganizerReports />;
  }

  const params = await searchParams;
  const activitiesResult = await listActivities("organizer", { page: 1, pageSize: 20 });
  const selectedId =
    typeof params.activity === "string" && activitiesResult.items.some((a) => a.id === params.activity)
      ? params.activity
      : activitiesResult.items[0]?.id ?? "";

  const detail = selectedId ? await getOrganizerActivityReport(selectedId) : { report: null, error: "" };
  const report = detail.report;

  return (
    <OrganizerReports
      apiMode
      apiActivities={activitiesResult.items}
      apiSelectedId={selectedId}
      apiStats={
        report
          ? {
              approved: report.approvedCount,
              attended: report.presentCount,
              totalHours: report.totalHours,
            }
          : { approved: 0, attended: 0, totalHours: 0 }
      }
      apiRows={[]}
    />
  );
}
