import { MyActivities } from "@/components/my-activities";
import { fetchBackendJson } from "@/lib/server/api-client";
import { readCoverMap } from "@/lib/server/cover-storage";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import type { Registration } from "@/types/domain";

export default async function MyRegistrationsPage() {
  await requireRole("student");
  const api = isApiMode();
  if (!api) {
    return <MyActivities apiMode={false} apiRegistrations={[]} coverByActivityId={{}} />;
  }
  const token = (await getAccessToken()) ?? "";
  const [registrations, coverByActivityId] = await Promise.all([
    fetchBackendJson<Registration[]>("/api/v1/me/registrations", token),
    readCoverMap(),
  ]);
  return <MyActivities apiMode={api} apiRegistrations={registrations} coverByActivityId={coverByActivityId} />;
}
