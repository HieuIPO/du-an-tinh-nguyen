import { StudentHistory } from "@/components/student-history";
import { myHistoryPath } from "@/lib/attendance-contract";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import type { HistorySummary } from "@/types/domain";

export default async function StudentHistoryPage() {
  await requireRole("student");
  const api = isApiMode();
  const summary = api
    ? await fetchBackendJson<HistorySummary>(myHistoryPath(), (await getAccessToken()) ?? "")
    : undefined;
  return <StudentHistory apiMode={api} apiSummary={summary} />;
}
