import { StudentFeedback } from "@/components/student-feedback";
import { parsePageParam } from "@/lib/report-contract";
import { getStudentFeedbackOverview } from "@/lib/server/report-service";

export default async function StudentFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string; page?: string }>;
}) {
  const params = await searchParams;
  const selectedActivityId =
    typeof params.activity === "string" && params.activity.trim()
      ? params.activity.trim()
      : undefined;
  const page = parsePageParam(params.page);

  const overview = await getStudentFeedbackOverview(selectedActivityId, page);

  return (
    <StudentFeedback
      isDemo={overview.isDemo}
      entries={overview.entries}
      page={overview.page}
      totalPages={overview.totalPages}
      selectedActivityId={selectedActivityId}
      selectedCheck={overview.selectedCheck}
      error={overview.error}
    />
  );
}
