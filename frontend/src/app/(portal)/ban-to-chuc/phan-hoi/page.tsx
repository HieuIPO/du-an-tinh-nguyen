import { OrganizerFeedback } from "@/components/organizer-feedback";
import { AdminDataUnavailable } from "@/components/admin-data-unavailable";
import { filterFeedbackEligibleActivities } from "@/lib/organizer-pipeline";
import { parseActivitySearchParam, parsePageParam } from "@/lib/report-contract";
import { getOrganizerFeedbackView } from "@/lib/server/report-service";
import { isApiMode, requireRole } from "@/lib/server/session";
import { dateLabel, timeLabel } from "@/lib/ui-format";

const getCurrentEpochMs = () => Date.now();

export default async function OrganizerFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{
    activity?: string | string[];
    page?: string | string[];
    activityPage?: string | string[];
    activitySearch?: string | string[];
  }>;
}) {
  await requireRole("organizer");
  const api = isApiMode();
  if (!api) {
    return <AdminDataUnavailable title="Phản hồi" />;
  }

  const params = await searchParams;
  const requested = typeof params.activity === "string" && params.activity.trim() ? params.activity.trim() : undefined;
  let view = await getOrganizerFeedbackView({
    selectedActivityId: requested,
    page: parsePageParam(params.page),
    activityPage: parsePageParam(params.activityPage),
    activitySearch: parseActivitySearchParam(params.activitySearch),
  });

  const eligibleOptions = filterFeedbackEligibleActivities(view.selectorOptions, getCurrentEpochMs());
  const selectedInEligible = Boolean(
    view.selectedActivity && eligibleOptions.some((a) => a.id === view.selectedActivity?.id),
  );

  if (!selectedInEligible && eligibleOptions.length > 0) {
    view = await getOrganizerFeedbackView({
      selectedActivityId: eligibleOptions[0].id,
      page: 1,
      activityPage: parsePageParam(params.activityPage),
      activitySearch: parseActivitySearchParam(params.activitySearch),
    });
  }

  const activeSelection = selectedInEligible
    ? view.selectedActivity
    : eligibleOptions.length > 0
      ? view.selectedActivity
      : null;

  const feedbackItems = activeSelection
    ? (view.feedbacks?.items ?? []).map((f) => ({
        name: f.studentName,
        code: f.studentId.slice(0, 8),
        rating: f.rating,
        comment: f.comment,
        date: `${dateLabel(f.createdAt)} ${timeLabel(f.createdAt)}`,
      }))
    : [];

  const total = activeSelection ? (view.feedbacks?.totalCount ?? 0) : 0;
  const avgVal =
    feedbackItems.length > 0
      ? (feedbackItems.reduce((s, f) => s + f.rating, 0) / feedbackItems.length).toFixed(1).replace(".", ",")
      : "–";

  return (
    <OrganizerFeedback
      key={activeSelection?.id ?? "empty"}
      apiMode
      apiActivities={eligibleOptions}
      apiSelectedId={activeSelection?.id ?? ""}
      apiFeedback={{
        total,
        avg: `${avgVal} / 5`,
        items: feedbackItems,
      }}
    />
  );
}
