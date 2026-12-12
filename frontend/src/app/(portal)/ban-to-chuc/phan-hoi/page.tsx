import { OrganizerFeedback } from "@/components/organizer-feedback";
import { parseActivitySearchParam, parsePageParam } from "@/lib/report-contract";
import { getOrganizerFeedbackView } from "@/lib/server/report-service";
import { isApiMode, requireRole } from "@/lib/server/session";
import { dateLabel, timeLabel } from "@/lib/ui-format";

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
    return <OrganizerFeedback />;
  }

  const params = await searchParams;
  const selected = typeof params.activity === "string" && params.activity.trim() ? params.activity.trim() : undefined;
  const view = await getOrganizerFeedbackView({
    selectedActivityId: selected,
    page: parsePageParam(params.page),
    activityPage: parsePageParam(params.activityPage),
    activitySearch: parseActivitySearchParam(params.activitySearch),
  });

  const feedbackItems = (view.feedbacks?.items ?? []).map((f) => ({
    name: f.studentName,
    code: f.studentId.slice(0, 8),
    rating: f.rating,
    comment: f.comment,
    date: `${dateLabel(f.createdAt)} ${timeLabel(f.createdAt)}`,
  }));

  const total = view.feedbacks?.totalCount ?? 0;
  const avgVal =
    feedbackItems.length > 0
      ? (feedbackItems.reduce((s, f) => s + f.rating, 0) / feedbackItems.length).toFixed(1).replace(".", ",")
      : "–";

  return (
    <OrganizerFeedback
      apiMode
      apiActivities={view.selectorOptions}
      apiSelectedId={view.selectedActivity?.id}
      apiFeedback={{
        total,
        avg: `${avgVal} / 5`,
        items: feedbackItems,
      }}
    />
  );
}
