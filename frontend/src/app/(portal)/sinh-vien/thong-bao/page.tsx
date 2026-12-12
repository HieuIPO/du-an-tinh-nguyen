import { StudentNotifications, type NotificationItem } from "@/components/student-notifications";
import { notificationListPath } from "@/lib/notification-path";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import { timeLabel } from "@/lib/ui-format";
import type { PagedResult } from "@/types/domain";

type BackendNotice = {
  id: string;
  activityId: string | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

function mapGroup(createdAt: string): NotificationItem["group"] {
  const diffDays = Math.floor((Date.now() - Date.parse(createdAt)) / 86_400_000);
  if (diffDays <= 0) return "Hôm nay";
  if (diffDays === 1) return "Hôm qua";
  return "Trước đó";
}

export default async function StudentNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireRole("student");
  const api = isApiMode();
  const raw = (await searchParams).page;
  const page = raw && /^[1-9]\d{0,4}$/.test(raw) ? Number(raw) : 1;

  let apiItems: NotificationItem[] | undefined;
  if (api) {
    const result = await fetchBackendJson<PagedResult<BackendNotice>>(
      notificationListPath(page),
      (await getAccessToken()) ?? "",
    );
    apiItems = result.items.map((n) => ({
      id: n.id,
      group: mapGroup(n.createdAt),
      type: n.type.includes("result") ? "result" : n.type.includes("reminder") ? "reminder" : "approval",
      title: n.title,
      body: n.message,
      time: timeLabel(n.createdAt),
      href: n.activityId ? `/sinh-vien/hoat-dong/${n.activityId}` : "/sinh-vien/hoat-dong",
      read: n.isRead,
    }));
  }

  return <StudentNotifications apiMode={api} apiItems={apiItems} />;
}
