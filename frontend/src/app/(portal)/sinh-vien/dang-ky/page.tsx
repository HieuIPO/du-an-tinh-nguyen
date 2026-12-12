import { MyActivities } from "@/components/my-activities";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import type { Registration } from "@/types/domain";

export default async function MyRegistrationsPage() {
  await requireRole("student");
  const api = isApiMode();
  const registrations = api
    ? await fetchBackendJson<Registration[]>("/api/v1/me/registrations", (await getAccessToken()) ?? "")
    : [];
  return <MyActivities apiMode={api} apiRegistrations={registrations} />;
}
