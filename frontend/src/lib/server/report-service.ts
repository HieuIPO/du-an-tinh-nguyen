import "server-only";
import { listActivities } from "@/lib/server/activities";
import { BackendError, fetchBackendFile, fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, getSession, isApiMode, isDemoMode, requireRole } from "@/lib/server/session";
import {
  FEEDBACK_LOOKUP_CONCURRENCY,
  ORGANIZER_ACTIVITY_PAGE_SIZE,
  STUDENT_FEEDBACK_PAGE_SIZE,
  activityExportPath,
  activityFeedbacksPath,
  activityReportPath,
  buildMockOrganizationReport,
  evaluateFeedbackEligibility,
  isOrganizerOwnerActivity,
  isValidGuid,
  loadStudentFeedbackPageEntries,
  mapFeedbackListError,
  mapReportError,
  mergeSelectedActivityOption,
  organizationReportPath,
  safeContentDisposition,
  safeExportFilename,
  XLSX_CONTENT_TYPE,
  type ActivityReport,
  type FeedbackEligibility,
  type FeedbackItem,
  type OrganizationReport,
  type OrganizerActivityDetail,
  type StudentFeedbackEntry,
} from "@/lib/report-contract";
import { activityDetailPath } from "@/lib/activity-query";
import type { Activity, HistorySummary, PagedResult, Registration } from "@/types/domain";

export async function getOrganizerReportOverview(): Promise<{
  isDemo: boolean;
  report: OrganizationReport | null;
  error: string;
}> {
  const user = await requireRole("organizer");
  if (isDemoMode()) {
    const activities = await listActivities("organizer", { pageSize: 50 });
    return {
      isDemo: true,
      report: buildMockOrganizationReport(
        user.organizationName ?? "Đơn vị tổ chức",
        activities.items,
      ),
      error: "",
    };
  }
  try {
    const report = await fetchBackendJson<OrganizationReport>(
      organizationReportPath(),
      (await getAccessToken()) ?? "",
    );
    return { isDemo: false, report, error: "" };
  } catch (error) {
    return {
      isDemo: false,
      report: null,
      error: error instanceof BackendError
        ? mapReportError(error.status)
        : "Không thể tải báo cáo đơn vị lúc này.",
    };
  }
}

export async function getOrganizerActivityReport(activityId: string): Promise<{
  report: ActivityReport | null;
  error: string;
}> {
  const user = await requireRole("organizer");
  if (isDemoMode()) {
    const activities = await listActivities("organizer", { pageSize: 50 });
    const mockReport = buildMockOrganizationReport(
      user.organizationName ?? "Đơn vị tổ chức",
      activities.items,
    );
    const found = mockReport.activities.find((a) => a.activityId === activityId) ?? null;
    return found
      ? { report: found, error: "" }
      : { report: null, error: "Không tìm thấy hoạt động yêu cầu." };
  }
  if (!isValidGuid(activityId)) {
    return { report: null, error: "Mã hoạt động không hợp lệ." };
  }
  try {
    const report = await fetchBackendJson<ActivityReport>(
      activityReportPath(activityId),
      (await getAccessToken()) ?? "",
    );
    return { report, error: "" };
  } catch (error) {
    return {
      report: null,
      error: error instanceof BackendError
        ? mapReportError(error.status)
        : "Không thể tải báo cáo hoạt động lúc này.",
    };
  }
}

export type ExportXlsxResult =
  | {
      ok: true;
      bytes: ArrayBuffer;
      contentType: string;
      filename: string;
      contentDisposition: string;
    }
  | { ok: false; status: number; error: string };

export async function exportOrganizerActivityXlsx(
  activityId: string,
): Promise<ExportXlsxResult> {
  if (isDemoMode()) {
    return {
      ok: false,
      status: 403,
      error: "Bản xem trước mẫu không hỗ trợ xuất tệp Excel thật.",
    };
  }
  if (!isApiMode()) {
    return {
      ok: false,
      status: 503,
      error: "Chưa bật chế độ kết nối backend API.",
    };
  }
  let user;
  try {
    user = await getSession();
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error: error instanceof BackendError ? mapReportError(error.status) : "Không thể xác thực phiên làm việc.",
    };
  }
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }
  if (user.role !== "organizer") {
    return {
      ok: false,
      status: 403,
      error: "Chỉ tài khoản Ban tổ chức mới có quyền xuất báo cáo Excel.",
    };
  }
  if (!isValidGuid(activityId)) {
    return { ok: false, status: 400, error: "Mã hoạt động không hợp lệ." };
  }
  const token = await getAccessToken();
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }

  try {
    const file = await fetchBackendFile(activityExportPath(activityId), token);
    if (!file || file.bytes.byteLength === 0) {
      return {
        ok: false,
        status: 502,
        error: "Tệp báo cáo từ máy chủ bị rỗng.",
      };
    }
    const filename = safeExportFilename(activityId, file.filename);
    const contentDisposition = safeContentDisposition(filename);
    return {
      ok: true,
      bytes: file.bytes,
      contentType: XLSX_CONTENT_TYPE,
      filename,
      contentDisposition,
    };
  } catch (error) {
    if (error instanceof BackendError) {
      const safeStatus = [400, 401, 403, 404, 409, 503].includes(error.status)
        ? error.status
        : 502;
      return { ok: false, status: safeStatus, error: mapReportError(error.status) };
    }
    return {
      ok: false,
      status: 502,
      error: "Không thể xuất tệp Excel lúc này. Vui lòng thử lại.",
    };
  }
}

export async function getOrganizerFeedbackView(options: {
  selectedActivityId?: string;
  page: number;
  activityPage: number;
  activitySearch: string;
}): Promise<{
  isDemo: boolean;
  activities: PagedResult<Activity>;
  selectorOptions: Activity[];
  selectedActivity: Activity | null;
  selectedOutsidePage: boolean;
  feedbacks: PagedResult<FeedbackItem> | null;
  error: string;
}> {
  await requireRole("organizer");
  const { selectedActivityId, page, activityPage, activitySearch } = options;
  const activities = await listActivities("organizer", {
    page: activityPage,
    pageSize: ORGANIZER_ACTIVITY_PAGE_SIZE,
    search: activitySearch || undefined,
  });

  if (isDemoMode()) {
    if (!selectedActivityId) {
      return {
        isDemo: true,
        activities,
        selectorOptions: activities.items,
        selectedActivity: null,
        selectedOutsidePage: false,
        feedbacks: null,
        error: "",
      };
    }
    let selectedActivity =
      activities.items.find((item) => item.id === selectedActivityId) ?? null;
    if (!selectedActivity && activitySearch) {
      const allDemo = await listActivities("organizer", {});
      selectedActivity =
        allDemo.items.find((item) => item.id === selectedActivityId) ?? null;
    }
    if (!selectedActivity) {
      return {
        isDemo: true,
        activities,
        selectorOptions: activities.items,
        selectedActivity: null,
        selectedOutsidePage: false,
        feedbacks: null,
        error: "Không tìm thấy hoạt động yêu cầu.",
      };
    }
    const selectorOptions = mergeSelectedActivityOption(
      activities.items,
      selectedActivity,
    );
    const selectedOutsidePage = !activities.items.some(
      (item) => item.id === selectedActivity.id,
    );
    return {
      isDemo: true,
      activities,
      selectorOptions,
      selectedActivity,
      selectedOutsidePage,
      feedbacks: { items: [], page: 1, pageSize: 12, totalCount: 0 },
      error: "",
    };
  }

  if (!selectedActivityId) {
    return {
      isDemo: false,
      activities,
      selectorOptions: activities.items,
      selectedActivity: null,
      selectedOutsidePage: false,
      feedbacks: null,
      error: "",
    };
  }

  if (!isValidGuid(selectedActivityId)) {
    return {
      isDemo: false,
      activities,
      selectorOptions: activities.items,
      selectedActivity: null,
      selectedOutsidePage: false,
      feedbacks: null,
      error: "Mã hoạt động không hợp lệ.",
    };
  }

  const token = (await getAccessToken()) ?? "";
  let detail: OrganizerActivityDetail;
  try {
    detail = await fetchBackendJson<OrganizerActivityDetail>(
      activityDetailPath(selectedActivityId),
      token,
    );
  } catch (error) {
    return {
      isDemo: false,
      activities,
      selectorOptions: activities.items,
      selectedActivity: null,
      selectedOutsidePage: false,
      feedbacks: null,
      error: error instanceof BackendError
        ? mapFeedbackListError(error.status)
        : "Không thể tải thông tin hoạt động lúc này.",
    };
  }

  if (!isOrganizerOwnerActivity(detail)) {
    return {
      isDemo: false,
      activities,
      selectorOptions: activities.items,
      selectedActivity: null,
      selectedOutsidePage: false,
      feedbacks: null,
      error: "Bạn chỉ có quyền xem phản hồi hoạt động thuộc đơn vị mình.",
    };
  }

  const selectorOptions = mergeSelectedActivityOption(activities.items, detail);
  const selectedOutsidePage = !activities.items.some(
    (item) => item.id === detail.id,
  );

  try {
    const feedbacks = await fetchBackendJson<PagedResult<FeedbackItem>>(
      activityFeedbacksPath(selectedActivityId, page, 12),
      token,
    );
    return {
      isDemo: false,
      activities,
      selectorOptions,
      selectedActivity: detail,
      selectedOutsidePage,
      feedbacks,
      error: "",
    };
  } catch (error) {
    return {
      isDemo: false,
      activities,
      selectorOptions,
      selectedActivity: detail,
      selectedOutsidePage,
      feedbacks: null,
      error: error instanceof BackendError
        ? mapFeedbackListError(error.status)
        : "Không thể tải danh sách phản hồi lúc này.",
    };
  }
}

export interface StudentFeedbackSelectionCheck {
  activityId: string;
  title: string;
  eligibility: FeedbackEligibility | null;
  error: string;
}

export async function getStudentFeedbackOverview(
  selectedActivityId?: string,
  page = 1,
): Promise<{
  isDemo: boolean;
  entries: StudentFeedbackEntry[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  selectedCheck: StudentFeedbackSelectionCheck | null;
  error: string;
}> {
  await requireRole("student");
  if (isDemoMode()) {
    return {
      isDemo: true,
      entries: [],
      page: 1,
      pageSize: STUDENT_FEEDBACK_PAGE_SIZE,
      totalCount: 0,
      totalPages: 1,
      selectedCheck: null,
      error: "",
    };
  }

  const token = (await getAccessToken()) ?? "";
  let history: HistorySummary;
  try {
    history = await fetchBackendJson<HistorySummary>("/api/v1/me/history", token);
  } catch (error) {
    return {
      isDemo: false,
      entries: [],
      page: 1,
      pageSize: STUDENT_FEEDBACK_PAGE_SIZE,
      totalCount: 0,
      totalPages: 1,
      selectedCheck: null,
      error: error instanceof BackendError
        ? mapFeedbackListError(error.status)
        : "Không thể tải lịch sử tham gia để kiểm tra điều kiện phản hồi.",
    };
  }

  const pagedEntries = await loadStudentFeedbackPageEntries(history.items, {
    page,
    pageSize: STUDENT_FEEDBACK_PAGE_SIZE,
    selectedActivityId,
    concurrency: FEEDBACK_LOOKUP_CONCURRENCY,
    fetchFeedback: async (activityId) => {
      if (!isValidGuid(activityId)) {
        throw new BackendError(400, "Mã hoạt động không hợp lệ.");
      }
      const result = await fetchBackendJson<PagedResult<FeedbackItem>>(
        activityFeedbacksPath(activityId, 1, 1),
        token,
      );
      return result.items[0] ?? null;
    },
    mapError: (reason) =>
      reason instanceof BackendError
        ? mapFeedbackListError(reason.status)
        : "Không thể kiểm tra trạng thái phản hồi hiện tại. Vui lòng thử lại.",
  });

  if (!selectedActivityId) {
    return {
      isDemo: false,
      entries: pagedEntries.entries,
      page: pagedEntries.page,
      pageSize: pagedEntries.pageSize,
      totalCount: pagedEntries.totalCount,
      totalPages: pagedEntries.totalPages,
      selectedCheck: null,
      error: "",
    };
  }

  if (!isValidGuid(selectedActivityId)) {
    return {
      isDemo: false,
      entries: pagedEntries.entries,
      page: pagedEntries.page,
      pageSize: pagedEntries.pageSize,
      totalCount: pagedEntries.totalCount,
      totalPages: pagedEntries.totalPages,
      selectedCheck: {
        activityId: selectedActivityId,
        title: "",
        eligibility: null,
        error: "Mã hoạt động không hợp lệ.",
      },
      error: "",
    };
  }

  if (history.items.some((item) => item.activityId === selectedActivityId)) {
    return {
      isDemo: false,
      entries: pagedEntries.entries,
      page: pagedEntries.page,
      pageSize: pagedEntries.pageSize,
      totalCount: pagedEntries.totalCount,
      totalPages: pagedEntries.totalPages,
      selectedCheck: null,
      error: "",
    };
  }

  const [activityResult, registrationsResult] = await Promise.allSettled([
    fetchBackendJson<Activity>(activityDetailPath(selectedActivityId), token),
    fetchBackendJson<Registration[]>("/api/v1/me/registrations", token),
  ]);

  if (activityResult.status === "rejected") {
    const status = activityResult.reason instanceof BackendError
      ? activityResult.reason.status
      : 500;
    return {
      isDemo: false,
      entries: pagedEntries.entries,
      page: pagedEntries.page,
      pageSize: pagedEntries.pageSize,
      totalCount: pagedEntries.totalCount,
      totalPages: pagedEntries.totalPages,
      selectedCheck: {
        activityId: selectedActivityId,
        title: "",
        eligibility: null,
        error: mapFeedbackListError(status),
      },
      error: "",
    };
  }

  const activity = activityResult.value;
  const registrationLookupError =
    activity.status === "completed" && registrationsResult.status === "rejected"
      ? registrationsResult.reason instanceof BackendError
        ? mapFeedbackListError(registrationsResult.reason.status)
        : "Không thể kiểm tra trạng thái đăng ký hiện tại. Vui lòng thử lại."
      : null;
  const registration = registrationsResult.status === "fulfilled"
    ? registrationsResult.value.find((r) => r.activityId === selectedActivityId) ?? null
    : null;

  return {
    isDemo: false,
    entries: pagedEntries.entries,
    page: pagedEntries.page,
    pageSize: pagedEntries.pageSize,
    totalCount: pagedEntries.totalCount,
    totalPages: pagedEntries.totalPages,
    selectedCheck: {
      activityId: activity.id,
      title: activity.title,
      eligibility: evaluateFeedbackEligibility({
        activityStatus: activity.status,
        registrationStatus: registration?.status ?? null,
        existingFeedback: null,
        feedbackLookupError: registrationLookupError,
      }),
      error: "",
    },
    error: "",
  };
}
