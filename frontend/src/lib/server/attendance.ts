import "server-only";
import { activityDetailPath } from "@/lib/activity-query";
import {
  attendanceSessionsPath,
  type ActivityDetail,
  type AttendanceSessionSummary,
} from "@/lib/attendance-contract";
import {
  ORGANIZER_SELECTOR_PAGE_SIZE,
  isValidGuid,
  mergeSelectedActivityOption,
  parseActivitySelectorQuery,
} from "@/lib/attendance-rules";
import { listActivities } from "@/lib/server/activities";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { registrationListPath } from "@/lib/workflow-path";
import type { Activity, PagedResult, Registration } from "@/types/domain";

export interface OrganizerAttendanceWorkspace {
  demo: boolean;
  activities: PagedResult<Activity>;
  activityOptions: Activity[];
  selectedParam: string;
  activityPage: number;
  activitySearch: string;
  selectedOnCurrentPage: boolean;
  selectedActivity: ActivityDetail | null;
  registrations: Registration[];
  sessions: AttendanceSessionSummary[];
  loadError: string;
  serverNowMs: number;
}

export async function loadOrganizerAttendanceWorkspace(rawParams: {
  activity?: unknown;
  activityPage?: unknown;
  activitySearch?: unknown;
}): Promise<OrganizerAttendanceWorkspace> {
  await requireRole("organizer");
  const demo = isDemoMode();
  const query = parseActivitySelectorQuery(rawParams);
  const requestedPage = demo ? 1 : query.activityPage;

  const activities = await listActivities("organizer", {
    page: requestedPage,
    pageSize: ORGANIZER_SELECTOR_PAGE_SIZE,
    search: query.activitySearch || undefined,
  });
  const serverNowMs = Date.now();

  let selectedActivity: ActivityDetail | null = null;
  let registrations: Registration[] = [];
  let sessions: AttendanceSessionSummary[] = [];
  let loadError = "";

  if (query.selectedActivity) {
    if (demo) {
      const allDemo = query.activitySearch
        ? await listActivities("organizer", { page: 1, pageSize: ORGANIZER_SELECTOR_PAGE_SIZE })
        : activities;
      const mockMatch = allDemo.items.find((item) => item.id === query.selectedActivity);
      if (mockMatch) {
        selectedActivity = { ...mockMatch, isOwnerOrganization: true };
      } else {
        loadError = "Không tìm thấy hoạt động mẫu.";
      }
    } else if (!isValidGuid(query.selectedActivity)) {
      loadError = "Mã hoạt động không hợp lệ.";
    } else {
      try {
        const token = (await getAccessToken()) ?? "";
        const [detail, regRows, sessionRows] = await Promise.all([
          fetchBackendJson<ActivityDetail>(activityDetailPath(query.selectedActivity), token),
          fetchBackendJson<Registration[]>(registrationListPath(query.selectedActivity), token),
          fetchBackendJson<AttendanceSessionSummary[]>(attendanceSessionsPath(query.selectedActivity), token),
        ]);
        if (!detail.isOwnerOrganization) {
          loadError = "Bạn không có quyền quản lý điểm danh hoạt động của đơn vị khác.";
        } else {
          selectedActivity = detail;
          registrations = regRows;
          sessions = sessionRows;
        }
      } catch (error) {
        if (error instanceof BackendError) {
          loadError =
            error.status === 403
              ? "Bạn không có quyền quản lý điểm danh hoạt động này."
              : error.status === 404
                ? "Không tìm thấy hoạt động yêu cầu."
                : error.message;
        } else {
          loadError = "Không thể tải dữ liệu điểm danh của hoạt động.";
        }
      }
    }
  }

  const selectedOnCurrentPage = selectedActivity
    ? activities.items.some((item) => item.id === selectedActivity.id)
    : false;
  const activityOptions = mergeSelectedActivityOption(activities.items, selectedActivity);

  return {
    demo,
    activities,
    activityOptions,
    selectedParam: query.selectedActivity,
    activityPage: activities.page || requestedPage,
    activitySearch: query.activitySearch,
    selectedOnCurrentPage,
    selectedActivity,
    registrations,
    sessions,
    loadError,
    serverNowMs,
  };
}
