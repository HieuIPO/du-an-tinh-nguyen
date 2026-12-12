import { StudentProfile } from "@/components/student-profile";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import type { MyProfile } from "@/types/domain";

export default async function StudentProfilePage() {
  await requireRole("student");
  const api = isApiMode();
  const profile = api
    ? await fetchBackendJson<MyProfile>("/api/v1/me/profile", (await getAccessToken()) ?? "")
    : null;
  return <StudentProfile apiMode={api} apiProfile={profile} />;
}
