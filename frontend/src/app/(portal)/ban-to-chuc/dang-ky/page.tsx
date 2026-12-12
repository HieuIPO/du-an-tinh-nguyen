import { Approvals } from "@/components/approvals";
import { listActivities } from "@/lib/server/activities";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import { registrationListPath } from "@/lib/workflow-path";
import type { Registration } from "@/types/domain";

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

  if (!api) {
    return <Approvals search={search} status={status} id={typeof params.activity === "string" ? params.activity : undefined} />;
  }

  const activitiesResult = await listActivities("organizer", { page: 1, pageSize: 20 });
  const selectedId =
    typeof params.activity === "string" && activitiesResult.items.some((a) => a.id === params.activity)
      ? params.activity
      : activitiesResult.items[0]?.id ?? "";

  const registrations = selectedId
    ? await fetchBackendJson<Registration[]>(registrationListPath(selectedId), (await getAccessToken()) ?? "")
    : [];

  return (
    <Approvals
      search={search}
      status={status}
      id={selectedId}
      apiMode
      apiActivities={activitiesResult.items}
      apiRegistrations={registrations}
    />
  );
}
