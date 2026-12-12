import type { Activity, ActivityStatus, HistorySummary, Registration } from "../types/domain";

export const XLSX_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export const STUDENT_FEEDBACK_PAGE_SIZE = 12;
export const FEEDBACK_LOOKUP_CONCURRENCY = 4;
export const ORGANIZER_ACTIVITY_PAGE_SIZE = 12;

const GUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";
const SAFE_EXPORT_FILENAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}\.xlsx$/;
const SAFE_HEADER_FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}\.xlsx$/;

export interface ActivityReport {
  activityId: string;
  activityTitle: string;
  organizationId: string;
  organizationName: string;
  status: ActivityStatus;
  isFinalized: boolean;
  registrationCount: number;
  approvedCount: number;
  presentCount: number;
  absentCount: number;
  totalHours: number;
}

export interface OrganizationReport {
  organizationId: string;
  organizationName: string;
  totalActivities: number;
  registrationCount: number;
  approvedCount: number;
  presentCount: number;
  absentCount: number;
  totalHours: number;
  activities: ActivityReport[];
}

export interface FeedbackItem {
  id: string;
  activityId: string;
  activityTitle: string;
  studentId: string;
  studentName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface FeedbackInput {
  rating: number;
  comment: string;
}

export type FeedbackEligibilityState =
  | "eligible"
  | "submitted"
  | "lookup_error"
  | "ineligible_not_completed"
  | "ineligible_attendance"
  | "ineligible_registration";

export interface FeedbackEligibility {
  state: FeedbackEligibilityState;
  reason: string;
  feedback?: FeedbackItem;
}

export interface OrganizerActivityDetail extends Activity {
  isOwnerOrganization?: boolean;
}

export interface StudentFeedbackEntry {
  historyItem: HistorySummary["items"][number];
  eligibility: FeedbackEligibility;
}

export function isValidGuid(value: string): boolean {
  return GUID_PATTERN.test(value) && value.toLowerCase() !== EMPTY_GUID;
}

function requireGuid(activityId: string): string {
  if (!isValidGuid(activityId)) {
    throw new Error("Mã hoạt động không hợp lệ.");
  }
  return activityId;
}

function boundedInt(value: number | undefined, fallback: number, maximum: number): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? Math.min(value, maximum)
    : fallback;
}

export function parsePageParam(value: unknown): number {
  return typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
}

export function parseActivitySearchParam(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

export function isOrganizerOwnerActivity(
  activity: OrganizerActivityDetail | null | undefined,
): boolean {
  return activity?.isOwnerOrganization === true;
}

export function mergeSelectedActivityOption(
  activities: Activity[],
  selected: Activity | null,
): Activity[] {
  if (!selected || activities.some((item) => item.id === selected.id)) {
    return activities;
  }
  return [selected, ...activities];
}

export function organizerFeedbackHref(params: {
  activity?: string;
  page?: number;
  activityPage?: number;
  activitySearch?: string;
}): string {
  const query = new URLSearchParams();
  if (params.activity?.trim()) query.set("activity", params.activity.trim());
  if (typeof params.page === "number" && Number.isSafeInteger(params.page) && params.page > 1) {
    query.set("page", String(params.page));
  }
  if (
    typeof params.activityPage === "number" &&
    Number.isSafeInteger(params.activityPage) &&
    params.activityPage > 1
  ) {
    query.set("activityPage", String(params.activityPage));
  }
  if (params.activitySearch?.trim()) {
    query.set("activitySearch", params.activitySearch.trim().slice(0, 100));
  }
  const qs = query.toString();
  return qs ? `/ban-to-chuc/phan-hoi?${qs}` : "/ban-to-chuc/phan-hoi";
}

export function studentFeedbackHref(params: {
  activity?: string;
  page?: number;
}): string {
  const query = new URLSearchParams();
  if (params.activity?.trim()) query.set("activity", params.activity.trim());
  if (typeof params.page === "number" && Number.isSafeInteger(params.page) && params.page > 1) {
    query.set("page", String(params.page));
  }
  const qs = query.toString();
  return qs ? `/sinh-vien/phan-hoi?${qs}` : "/sinh-vien/phan-hoi";
}

export function paginateStudentHistory(
  items: HistorySummary["items"],
  page: number,
  pageSize = STUDENT_FEEDBACK_PAGE_SIZE,
  selectedActivityId?: string,
) {
  const safePage = boundedInt(page, 1, 100_000);
  const safeSize = boundedInt(pageSize, STUDENT_FEEDBACK_PAGE_SIZE, 50);
  const ordered =
    selectedActivityId && items.some((item) => item.activityId === selectedActivityId)
      ? [
          ...items.filter((item) => item.activityId === selectedActivityId),
          ...items.filter((item) => item.activityId !== selectedActivityId),
        ]
      : items;

  const totalCount = ordered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
  const start = (safePage - 1) * safeSize;
  return {
    items: ordered.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalCount,
    totalPages,
  };
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  if (items.length === 0) return [];
  const safeLimit = Math.max(1, Math.min(Math.floor(limit) || 1, items.length));
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let cursor = 0;

  async function runWorker() {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      try {
        const value = await worker(items[index], index);
        results[index] = { status: "fulfilled", value };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }

  await Promise.all(Array.from({ length: safeLimit }, () => runWorker()));
  return results;
}

export async function loadStudentFeedbackPageEntries(
  historyItems: HistorySummary["items"],
  options: {
    page: number;
    pageSize?: number;
    selectedActivityId?: string;
    concurrency?: number;
    fetchFeedback: (activityId: string) => Promise<FeedbackItem | null>;
    mapError: (reason: unknown) => string;
  },
) {
  const paged = paginateStudentHistory(
    historyItems,
    options.page,
    options.pageSize ?? STUDENT_FEEDBACK_PAGE_SIZE,
    options.selectedActivityId,
  );

  const lookups = await mapWithConcurrency(
    paged.items,
    options.concurrency ?? FEEDBACK_LOOKUP_CONCURRENCY,
    async (item) => {
      if (item.attendanceStatus !== "present") return null;
      return options.fetchFeedback(item.activityId);
    },
  );

  const entries: StudentFeedbackEntry[] = paged.items.map((historyItem, index) => {
    const lookup = lookups[index];
    if (lookup && lookup.status === "rejected") {
      return {
        historyItem,
        eligibility: evaluateFeedbackEligibility({
          historyItem,
          existingFeedback: null,
          feedbackLookupError: options.mapError(lookup.reason),
        }),
      };
    }
    const existingFeedback = lookup && lookup.status === "fulfilled" ? lookup.value : null;
    return {
      historyItem,
      eligibility: evaluateFeedbackEligibility({ historyItem, existingFeedback }),
    };
  });

  return {
    ...paged,
    entries,
  };
}

export function organizationReportPath(): string {
  return "/api/v1/reports/organization";
}

export function activityReportPath(activityId: string): string {
  return `/api/v1/activities/${requireGuid(activityId)}/report`;
}

export function activityExportPath(activityId: string): string {
  return `/api/v1/activities/${requireGuid(activityId)}/export`;
}

export function activityFeedbackSubmitPath(activityId: string): string {
  return `/api/v1/activities/${requireGuid(activityId)}/feedbacks`;
}

export function activityFeedbacksPath(
  activityId: string,
  page?: number,
  pageSize?: number,
): string {
  const id = requireGuid(activityId);
  const query = new URLSearchParams({
    page: String(boundedInt(page, 1, 100_000)),
    pageSize: String(boundedInt(pageSize, 12, 50)),
  });
  return `/api/v1/activities/${id}/feedbacks?${query}`;
}

export function safeExportFilename(
  activityId: string,
  backendFilename?: string | null,
): string {
  const validId = requireGuid(activityId);
  const fallback = `bao-cao-hoat-dong-${validId.replace(/-/g, "").toLowerCase()}.xlsx`;
  if (!backendFilename || typeof backendFilename !== "string") return fallback;
  const trimmed = backendFilename.trim();
  return SAFE_EXPORT_FILENAME.test(trimmed) ? trimmed : fallback;
}

export function safeContentDisposition(filename: string): string {
  if (!SAFE_HEADER_FILENAME.test(filename) || filename.includes("..")) {
    throw new Error("Tên tệp tải xuống không hợp lệ.");
  }
  return `attachment; filename="${filename}"`;
}

export type FeedbackParseResult =
  | { ok: true; value: FeedbackInput }
  | { ok: false; error: string };

export function parseFeedbackInput(data: FormData): FeedbackParseResult {
  const rawRating = data.get("rating");
  const rawComment = data.get("comment");
  if (typeof rawRating !== "string" || !/^[1-5]$/.test(rawRating.trim())) {
    return { ok: false, error: "Vui lòng chọn điểm đánh giá từ 1 đến 5." };
  }
  if (typeof rawComment !== "string") {
    return { ok: false, error: "Nội dung phản hồi không hợp lệ." };
  }
  const comment = rawComment.trim();
  if (!comment) {
    return { ok: false, error: "Nội dung phản hồi không được để trống." };
  }
  if (comment.length > 1000) {
    return { ok: false, error: "Nội dung phản hồi không được vượt quá 1000 ký tự." };
  }
  return { ok: true, value: { rating: Number(rawRating.trim()), comment } };
}

export interface EligibilityContext {
  historyItem?: HistorySummary["items"][number] | null;
  activityStatus?: ActivityStatus | null;
  registrationStatus?: Registration["status"] | null;
  existingFeedback?: FeedbackItem | null;
  feedbackLookupError?: string | null;
}

export function evaluateFeedbackEligibility(
  context: EligibilityContext,
): FeedbackEligibility {
  if (context.existingFeedback) {
    return {
      state: "submitted",
      reason: "Bạn đã gửi phản hồi cho hoạt động này.",
      feedback: context.existingFeedback,
    };
  }
  if (context.historyItem) {
    if (context.historyItem.attendanceStatus !== "present") {
      return {
        state: "ineligible_attendance",
        reason: "Chỉ sinh viên được duyệt và có mặt điểm danh mới được gửi phản hồi.",
      };
    }
    if (context.feedbackLookupError) {
      return {
        state: "lookup_error",
        reason: context.feedbackLookupError,
      };
    }
    return {
      state: "eligible",
      reason: "Đủ điều kiện gửi phản hồi sau khi hoạt động đã chốt giờ.",
    };
  }
  if (context.feedbackLookupError) {
    return {
      state: "lookup_error",
      reason: context.feedbackLookupError,
    };
  }
  if (context.activityStatus && context.activityStatus !== "completed") {
    return {
      state: "ineligible_not_completed",
      reason: "Chỉ được gửi phản hồi sau khi hoạt động đã kết thúc và chốt giờ.",
    };
  }
  if (context.registrationStatus && context.registrationStatus !== "approved") {
    return {
      state: "ineligible_registration",
      reason: "Đơn đăng ký của bạn chưa được duyệt hoặc đã bị hủy/từ chối.",
    };
  }
  return {
    state: "ineligible_attendance",
    reason: "Chỉ sinh viên đã được duyệt và có mặt điểm danh tại hoạt động mới được gửi phản hồi.",
  };
}

export function mapReportError(status: number): string {
  switch (status) {
    case 401:
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case 403:
      return "Bạn chỉ có quyền xem và xuất báo cáo hoạt động thuộc đơn vị mình.";
    case 404:
      return "Không tìm thấy hoạt động hoặc đơn vị tổ chức yêu cầu.";
    case 503:
      return "Không thể kết nối máy chủ báo cáo lúc này.";
    default:
      return "Không thể xử lý yêu cầu báo cáo lúc này. Vui lòng thử lại.";
  }
}

export function mapFeedbackListError(status: number): string {
  switch (status) {
    case 400:
      return "Tham số tải danh sách phản hồi không hợp lệ.";
    case 401:
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case 403:
      return "Bạn chỉ có quyền xem phản hồi hoạt động thuộc đơn vị mình.";
    case 404:
      return "Không tìm thấy hoạt động yêu cầu.";
    case 503:
      return "Không thể kết nối máy chủ phản hồi lúc này.";
    default:
      return "Không thể tải danh sách phản hồi lúc này. Vui lòng thử lại.";
  }
}

export function mapFeedbackSubmitError(status: number): string {
  switch (status) {
    case 400:
      return "Không thể gửi phản hồi. Hoạt động phải đã kết thúc và chốt giờ, điểm từ 1–5 và nội dung tối đa 1000 ký tự.";
    case 401:
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case 403:
      return "Chỉ sinh viên đã được duyệt và có mặt điểm danh tại hoạt động mới được gửi phản hồi.";
    case 404:
      return "Không tìm thấy hoạt động yêu cầu.";
    case 409:
      return "Bạn đã gửi phản hồi cho hoạt động này rồi.";
    case 422:
      return "Dữ liệu phản hồi không hợp lệ.";
    case 503:
      return "Không thể kết nối máy chủ phản hồi lúc này.";
    default:
      return "Không thể gửi phản hồi lúc này. Vui lòng thử lại.";
  }
}

export function buildMockOrganizationReport(
  organizationName: string,
  activities: Activity[],
): OrganizationReport {
  const activityReports: ActivityReport[] = activities.map((activity) => {
    const isFinalized = activity.status === "completed";
    const presentCount = isFinalized ? activity.approvedCount : 0;
    const totalHours = isFinalized
      ? Math.round(presentCount * activity.expectedHours * 100) / 100
      : 0;
    return {
      activityId: activity.id,
      activityTitle: activity.title,
      organizationId: "demo-organization",
      organizationName: activity.organizationName,
      status: activity.status,
      isFinalized,
      registrationCount: activity.approvedCount,
      approvedCount: activity.approvedCount,
      presentCount,
      absentCount: 0,
      totalHours,
    };
  });

  return {
    organizationId: "demo-organization",
    organizationName,
    totalActivities: activityReports.length,
    registrationCount: activityReports.reduce((sum, item) => sum + item.registrationCount, 0),
    approvedCount: activityReports.reduce((sum, item) => sum + item.approvedCount, 0),
    presentCount: activityReports.reduce((sum, item) => sum + item.presentCount, 0),
    absentCount: activityReports.reduce((sum, item) => sum + item.absentCount, 0),
    totalHours: Math.round(
      activityReports.reduce((sum, item) => sum + item.totalHours, 0) * 100,
    ) / 100,
    activities: activityReports,
  };
}

export function formatHours(hours: number): string {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(hours);
}

export function formatDateTime(value: string): string {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return "Không rõ thời gian";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date(parsed));
}

export function attendanceRateLabel(presentCount: number, approvedCount: number): string {
  if (approvedCount <= 0) return "—";
  return `${Math.round((presentCount / approvedCount) * 100)}%`;
}
