import test from "node:test";
import assert from "node:assert/strict";
import {
  FEEDBACK_LOOKUP_CONCURRENCY,
  ORGANIZER_ACTIVITY_PAGE_SIZE,
  STUDENT_FEEDBACK_PAGE_SIZE,
  activityExportPath,
  activityFeedbackSubmitPath,
  activityFeedbacksPath,
  activityReportPath,
  attendanceRateLabel,
  buildMockOrganizationReport,
  evaluateFeedbackEligibility,
  formatDateTime,
  formatHours,
  isOrganizerOwnerActivity,
  isValidGuid,
  loadStudentFeedbackPageEntries,
  mapFeedbackListError,
  mapFeedbackSubmitError,
  mapReportError,
  mapWithConcurrency,
  mergeSelectedActivityOption,
  organizationReportPath,
  organizerFeedbackHref,
  paginateStudentHistory,
  parseActivitySearchParam,
  parseFeedbackInput,
  parsePageParam,
  safeContentDisposition,
  safeExportFilename,
  studentFeedbackHref,
} from "../src/lib/report-contract.ts";

const validId = "44444444-4444-4444-4444-444444444404";
const emptyGuid = "00000000-0000-0000-0000-000000000000";

test("report and feedback paths validate GUIDs and clamp pagination", () => {
  assert.equal(isValidGuid(validId), true);
  assert.equal(isValidGuid(emptyGuid), false);
  assert.equal(isValidGuid("../../etc/passwd"), false);

  assert.equal(organizationReportPath(), "/api/v1/reports/organization");
  assert.equal(activityReportPath(validId), `/api/v1/activities/${validId}/report`);
  assert.equal(activityExportPath(validId), `/api/v1/activities/${validId}/export`);
  assert.equal(activityFeedbackSubmitPath(validId), `/api/v1/activities/${validId}/feedbacks`);
  assert.equal(
    activityFeedbacksPath(validId, 2, 12),
    `/api/v1/activities/${validId}/feedbacks?page=2&pageSize=12`,
  );
  assert.equal(
    activityFeedbacksPath(validId, -1, 500),
    `/api/v1/activities/${validId}/feedbacks?page=1&pageSize=50`,
  );

  assert.throws(() => activityReportPath(emptyGuid));
  assert.throws(() => activityExportPath(`${validId}?foo=bar`));
  assert.throws(() => activityFeedbackSubmitPath("../me"));
  assert.throws(() => activityFeedbacksPath("../auth/me"));
});

test("safeExportFilename and safeContentDisposition block header and path injection", () => {
  const defaultName = safeExportFilename(validId);
  assert.equal(defaultName, "bao-cao-hoat-dong-44444444444444444444444444444404.xlsx");
  assert.equal(
    safeExportFilename(validId, "bao-cao-hoat-dong-44444444444444444444444444444404.xlsx"),
    "bao-cao-hoat-dong-44444444444444444444444444444404.xlsx",
  );

  // Reject unsafe server/user-provided filenames and fall back safely to GUID-derived name
  assert.equal(safeExportFilename(validId, '../../secret.xlsx'), defaultName);
  assert.equal(safeExportFilename(validId, 'bad"\r\nX-Injected: 1.xlsx'), defaultName);
  assert.equal(safeExportFilename(validId, 'evil; filename*=utf-8.xlsx'), defaultName);
  assert.equal(safeExportFilename(validId, 'report.exe'), defaultName);
  assert.equal(safeExportFilename(validId, 'foo..bar.xlsx'), defaultName);

  assert.equal(
    safeContentDisposition(defaultName),
    `attachment; filename="${defaultName}"`,
  );
  assert.throws(() => safeContentDisposition('bad"\r\n.xlsx'));
  assert.throws(() => safeContentDisposition("../secret.xlsx"));
});

test("parseFeedbackInput validates integer rating 1..5 and trimmed comment 1..1000", () => {
  const valid = new FormData();
  valid.set("rating", "5");
  valid.set("comment", "  Hoạt động tổ chức chu đáo, điều phối rõ ràng.  ");
  assert.deepEqual(parseFeedbackInput(valid), {
    ok: true,
    value: {
      rating: 5,
      comment: "Hoạt động tổ chức chu đáo, điều phối rõ ràng.",
    },
  });

  const badRatings = ["0", "6", "4.5", "abc", ""];
  for (const r of badRatings) {
    const fd = new FormData();
    fd.set("rating", r);
    fd.set("comment", "Hợp lệ");
    const res = parseFeedbackInput(fd);
    assert.equal(res.ok, false);
  }

  const blankComment = new FormData();
  blankComment.set("rating", "4");
  blankComment.set("comment", "   \n\t  ");
  assert.equal(parseFeedbackInput(blankComment).ok, false);

  const longComment = new FormData();
  longComment.set("rating", "4");
  longComment.set("comment", "a".repeat(1001));
  assert.equal(parseFeedbackInput(longComment).ok, false);

  const fileComment = new FormData();
  fileComment.set("rating", "4");
  fileComment.set("comment", new File(["hello"], "note.txt"));
  assert.equal(parseFeedbackInput(fileComment).ok, false);
});

test("evaluateFeedbackEligibility enforces completed + present + single submission", () => {
  const submitted = {
    id: "fb-1",
    activityId: validId,
    activityTitle: "Tủ sách cộng đồng",
    studentId: "st-1",
    studentName: "Trần Thị Bình",
    rating: 5,
    comment: "Rất ý nghĩa",
    createdAt: "2026-11-24T08:00:00Z",
  };

  assert.equal(
    evaluateFeedbackEligibility({
      historyItem: {
        registrationId: "reg-1",
        activityId: validId,
        activityTitle: "Tủ sách cộng đồng",
        category: "Giáo dục",
        startsAt: "2026-11-22T01:00:00Z",
        endsAt: "2026-11-22T04:30:00Z",
        attendanceStatus: "present",
        recordedHours: 3.5,
      },
      existingFeedback: submitted,
    }).state,
    "submitted",
  );

  assert.equal(
    evaluateFeedbackEligibility({
      historyItem: {
        registrationId: "reg-1",
        activityId: validId,
        activityTitle: "Tủ sách cộng đồng",
        category: "Giáo dục",
        startsAt: "2026-11-22T01:00:00Z",
        endsAt: "2026-11-22T04:30:00Z",
        attendanceStatus: "present",
        recordedHours: 3.5,
      },
      existingFeedback: null,
    }).state,
    "eligible",
  );

  assert.equal(
    evaluateFeedbackEligibility({
      historyItem: {
        registrationId: "reg-2",
        activityId: validId,
        activityTitle: "Tủ sách cộng đồng",
        category: "Giáo dục",
        startsAt: "2026-11-22T01:00:00Z",
        endsAt: "2026-11-22T04:30:00Z",
        attendanceStatus: "absent",
        recordedHours: 0,
      },
      existingFeedback: null,
    }).state,
    "ineligible_attendance",
  );

  assert.equal(
    evaluateFeedbackEligibility({
      activityStatus: "open",
      existingFeedback: null,
    }).state,
    "ineligible_not_completed",
  );

  assert.equal(
    evaluateFeedbackEligibility({
      activityStatus: "completed",
      registrationStatus: "rejected",
      existingFeedback: null,
    }).state,
    "ineligible_registration",
  );

  const lookupError = evaluateFeedbackEligibility({
    historyItem: {
      registrationId: "reg-3",
      activityId: validId,
      activityTitle: "Tủ sách cộng đồng",
      category: "Giáo dục",
      startsAt: "2026-11-22T01:00:00Z",
      endsAt: "2026-11-22T04:30:00Z",
      attendanceStatus: "present",
      recordedHours: 3.5,
    },
    existingFeedback: null,
    feedbackLookupError: "Không thể kết nối máy chủ phản hồi lúc này.",
  });
  assert.equal(lookupError.state, "lookup_error");
  assert.equal(lookupError.reason, "Không thể kết nối máy chủ phản hồi lúc này.");

  assert.equal(
    evaluateFeedbackEligibility({
      historyItem: {
        registrationId: "reg-4",
        activityId: validId,
        activityTitle: "Tủ sách cộng đồng",
        category: "Giáo dục",
        startsAt: "2026-11-22T01:00:00Z",
        endsAt: "2026-11-22T04:30:00Z",
        attendanceStatus: "absent",
        recordedHours: 0,
      },
      existingFeedback: null,
      feedbackLookupError: "Không thể kết nối máy chủ phản hồi lúc này.",
    }).state,
    "ineligible_attendance",
  );
});

test("error mappers and page parser return safe bounded results", () => {
  assert.equal(parsePageParam("3"), 3);
  assert.equal(parsePageParam("0"), 1);
  assert.equal(parsePageParam("-5"), 1);
  assert.equal(parsePageParam("999999"), 1);
  assert.equal(parsePageParam(["2"]), 1);

  assert.match(mapFeedbackSubmitError(409), /đã gửi phản hồi/i);
  assert.match(mapFeedbackSubmitError(403), /có mặt điểm danh/i);
  assert.match(mapReportError(403), /đơn vị mình/i);
  assert.match(mapFeedbackListError(404), /Không tìm thấy/i);
});

test("buildMockOrganizationReport builds read-only preview summary without fake hours for open activities", () => {
  const report = buildMockOrganizationReport("Đội tình nguyện sinh viên", [
    {
      id: "a1",
      title: "Chủ nhật xanh",
      description: "Mô tả",
      category: "Môi trường",
      organizationName: "Đội tình nguyện sinh viên",
      location: "Cổng chính",
      startsAt: "2026-12-13T07:00:00+07:00",
      endsAt: "2026-12-13T11:00:00+07:00",
      registrationDeadline: "2026-12-12T17:00:00+07:00",
      capacity: 60,
      approvedCount: 38,
      expectedHours: 4,
      status: "open",
    },
    {
      id: "a2",
      title: "Tủ sách",
      description: "Mô tả",
      category: "Giáo dục",
      organizationName: "Đội tình nguyện sinh viên",
      location: "Thư viện",
      startsAt: "2026-11-22T08:00:00+07:00",
      endsAt: "2026-11-22T11:30:00+07:00",
      registrationDeadline: "2026-11-20T17:00:00+07:00",
      capacity: 25,
      approvedCount: 10,
      expectedHours: 3.5,
      status: "completed",
    },
  ]);

  assert.equal(report.totalActivities, 2);
  assert.equal(report.approvedCount, 48);
  assert.equal(report.presentCount, 10);
  assert.equal(report.totalHours, 35);
  assert.equal(report.activities[0].isFinalized, false);
  assert.equal(report.activities[0].totalHours, 0);
  assert.equal(report.activities[1].isFinalized, true);
});

test("formatting helpers handle hours, dates, and zero-safe attendance rates", () => {
  assert.equal(attendanceRateLabel(0, 0), "—");
  assert.equal(attendanceRateLabel(3, 4), "75%");
  assert.equal(formatHours(3.5), "3,5");
  assert.equal(formatDateTime("not-a-date"), "Không rõ thời gian");
  assert.notEqual(formatDateTime("2026-11-24T08:00:00Z"), "Không rõ thời gian");
});

function makeHistoryItem(index: number, attendanceStatus = "present") {
  const suffix = String(index).padStart(12, "0");
  return {
    registrationId: `11111111-1111-1111-1111-${suffix}`,
    activityId: `44444444-4444-4444-4444-${suffix}`,
    activityTitle: `Hoạt động ${index}`,
    category: "Cộng đồng",
    startsAt: "2026-11-22T01:00:00Z",
    endsAt: "2026-11-22T04:00:00Z",
    attendanceStatus,
    recordedHours: attendanceStatus === "present" ? 3 : 0,
  };
}

test("student feedback paginates 12 per page before lookup, caps concurrency at 4, and preserves fail-closed lookup_error", async () => {
  assert.equal(STUDENT_FEEDBACK_PAGE_SIZE, 12);
  assert.equal(FEEDBACK_LOOKUP_CONCURRENCY, 4);

  const items = Array.from({ length: 25 }, (_, i) => makeHistoryItem(i + 1));
  const page2Slice = paginateStudentHistory(items, 2, 12);
  assert.equal(page2Slice.totalCount, 25);
  assert.equal(page2Slice.totalPages, 3);
  assert.equal(page2Slice.page, 2);
  assert.equal(page2Slice.items.length, 12);
  assert.equal(page2Slice.items[0].activityTitle, "Hoạt động 13");
  assert.equal(page2Slice.items[11].activityTitle, "Hoạt động 24");

  const calledIds: string[] = [];
  let active = 0;
  let maxActive = 0;
  const page2Result = await loadStudentFeedbackPageEntries(items, {
    page: 2,
    pageSize: STUDENT_FEEDBACK_PAGE_SIZE,
    concurrency: FEEDBACK_LOOKUP_CONCURRENCY,
    fetchFeedback: async (activityId) => {
      calledIds.push(activityId);
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((resolve) => setTimeout(resolve, 10));
      active--;
      if (activityId === items[13].activityId) {
        throw new Error("503 outage");
      }
      if (activityId === items[12].activityId) {
        return {
          id: "fb-13",
          activityId,
          activityTitle: "Hoạt động 13",
          studentId: "st-1",
          studentName: "SV",
          rating: 5,
          comment: "Tốt",
          createdAt: "2026-11-24T08:00:00Z",
        };
      }
      return null;
    },
    mapError: () => "Không thể kiểm tra trạng thái phản hồi hiện tại.",
  });

  // Only page 2 items (13..24) were queried; zero off-page calls (1..12, 25)
  assert.equal(calledIds.length, 12);
  assert.deepEqual(
    calledIds,
    items.slice(12, 24).map((x) => x.activityId),
  );
  assert.ok(maxActive >= 2 && maxActive <= 4, `expected maxActive <= 4, got ${maxActive}`);
  assert.equal(page2Result.entries[0].eligibility.state, "submitted");
  assert.equal(page2Result.entries[1].eligibility.state, "lookup_error");
  assert.equal(page2Result.entries[2].eligibility.state, "eligible");
});

test("student feedback prioritizes selectedActivityId onto page 1 without duplicating across pages", () => {
  const items = Array.from({ length: 15 }, (_, i) => makeHistoryItem(i + 1));
  const selectedId = items[13].activityId;
  const page1 = paginateStudentHistory(items, 1, 12, selectedId);
  const page2 = paginateStudentHistory(items, 2, 12, selectedId);

  assert.equal(page1.items[0].activityId, selectedId);
  assert.equal(page1.items.length, 12);
  assert.equal(page2.items.length, 3);
  assert.equal(
    page2.items.some((item) => item.activityId === selectedId),
    false,
  );
});

test("mapWithConcurrency preserves ordering and isolates errors", async () => {
  let active = 0;
  let maxActive = 0;
  const results = await mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active--;
    if (n === 4) throw new Error("boom");
    return n * 10;
  });

  assert.ok(maxActive <= 2);
  assert.equal(results[0].status, "fulfilled");
  if (results[0].status === "fulfilled") assert.equal(results[0].value, 10);
  assert.equal(results[3].status, "rejected");
  assert.equal(results[5].status, "fulfilled");
  if (results[5].status === "fulfilled") assert.equal(results[5].value, 60);
});

test("organizer feedback selector helpers handle search bounds, outside-page selection, ownership, and nav hrefs", () => {
  assert.equal(ORGANIZER_ACTIVITY_PAGE_SIZE, 12);
  assert.equal(parseActivitySearchParam("  mùa thi  "), "mùa thi");
  assert.equal(parseActivitySearchParam("a".repeat(150)).length, 100);
  assert.equal(parseActivitySearchParam(["x"]), "");

  const act1 = {
    id: validId,
    title: "Tủ sách",
    description: "",
    category: "Giáo dục",
    organizationName: "CLB",
    location: "Thư viện",
    startsAt: "2026-11-22T08:00:00+07:00",
    endsAt: "2026-11-22T11:30:00+07:00",
    registrationDeadline: "2026-11-20T17:00:00+07:00",
    capacity: 25,
    approvedCount: 10,
    expectedHours: 3.5,
    status: "completed" as const,
    isOwnerOrganization: true,
  };
  const act2 = { ...act1, id: "44444444-4444-4444-4444-444444444499", title: "Hiến máu" };
  const foreign = { ...act1, id: "44444444-4444-4444-4444-444444444488", isOwnerOrganization: false };

  assert.equal(isOrganizerOwnerActivity(act1), true);
  assert.equal(isOrganizerOwnerActivity(foreign), false);
  assert.equal(isOrganizerOwnerActivity({ ...act1, isOwnerOrganization: undefined }), false);

  // Selected outside current page is prepended once
  const merged = mergeSelectedActivityOption([act2], act1);
  assert.deepEqual(
    merged.map((a) => a.id),
    [act1.id, act2.id],
  );
  // Already in page -> no duplicate
  assert.equal(mergeSelectedActivityOption([act1, act2], act1).length, 2);

  assert.equal(
    organizerFeedbackHref({
      activity: validId,
      page: 2,
      activityPage: 3,
      activitySearch: "tủ sách",
    }),
    `/ban-to-chuc/phan-hoi?activity=${validId}&page=2&activityPage=3&activitySearch=t%E1%BB%A7+s%C3%A1ch`,
  );
  assert.equal(
    organizerFeedbackHref({ page: 1, activityPage: 1, activitySearch: "" }),
    "/ban-to-chuc/phan-hoi",
  );
  assert.equal(
    studentFeedbackHref({ activity: validId, page: 2 }),
    `/sinh-vien/phan-hoi?activity=${validId}&page=2`,
  );
  assert.equal(studentFeedbackHref({ page: 1 }), "/sinh-vien/phan-hoi");
});
