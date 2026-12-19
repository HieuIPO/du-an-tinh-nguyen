import { Approvals } from "@/components/approvals";
import { AdminDataUnavailable } from "@/components/admin-data-unavailable";
import { filterApprovalEligibleActivities } from "@/lib/organizer-pipeline";
import { listActivities } from "@/lib/server/activities";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import { registrationListPath } from "@/lib/workflow-path";
import type { Registration } from "@/types/domain";

const getCurrentEpochMs = () => Date.now();

export default async function ReviewRegistrations({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string; q?: string; status?: string }>;
}) {
  await requireRole("organizer");
  const api = isApiMode();
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.slice(0, 100).trim() : "";
  const status = typeof params.status === "string" ? params.status : "pending";

  if (!api) return <AdminDataUnavailable title="Duyệt đăng ký" />;

  const activitiesResult = await listActivities("organizer", { page: 1, pageSize: 50 });
  const eligibleActivities = filterApprovalEligibleActivities(activitiesResult.items);
  const selectedId =
    typeof params.activity === "string" && eligibleActivities.some((a) => a.id === params.activity)
      ? params.activity
      : eligibleActivities[0]?.id ?? "";

  const registrations = selectedId
    ? await fetchBackendJson<Registration[]>(registrationListPath(selectedId), (await getAccessToken()) ?? "")
    : [];

  return (
    <Approvals
      key={selectedId || "empty"}
      search={search}
      status={status}
      id={selectedId}
      apiMode
      apiActivities={eligibleActivities}
      apiRegistrations={registrations}
      serverNowMs={getCurrentEpochMs()}
    />
  );
}
