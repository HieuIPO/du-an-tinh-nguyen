import test from "node:test";
import assert from "node:assert/strict";
import {
  ORGANIZER_SELECTOR_PAGE_SIZE,
  attendanceStatusLabel,
  buildOrganizerAttendanceHref,
  encodeQrSessionPayload,
  evaluateFinalizationReadiness,
  filterAttendanceEligibleActivities,
  formatQrCameraError,
  isValidGuid,
  mergeSelectedActivityOption,
  parseActivitySelectorQuery,
  parseDurationMinutes,
  parseQrCheckInInput,
  validateFinalizeOverrides,
  validateManualAttendanceInput,
} from "../src/lib/attendance-rules.ts";
import type { Activity } from "../src/types/domain.ts";

const activityId = "11111111-2222-3333-4444-555555555555";
const reg1 = "aaaaaaaa-1111-2222-3333-444444444444";
const reg2 = "bbbbbbbb-1111-2222-3333-444444444444";
const sampleToken = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdEfGhIjKlMnOpQrStUvWxYz";

test("isValidGuid matches standard UUID strings only", () => {
  assert.equal(isValidGuid(activityId), true);
  assert.equal(isValidGuid(activityId.toUpperCase()), true);
  assert.equal(isValidGuid("00000000-0000-0000-0000-000000000000"), false);
  assert.equal(isValidGuid("bad-guid"), false);
});

test("parseDurationMinutes enforces 1..240 bounds with 15-minute default", () => {
  assert.equal(parseDurationMinutes(null), 15);
  assert.equal(parseDurationMinutes(""), 15);
  assert.equal(parseDurationMinutes("  "), 15);
  assert.equal(parseDurationMinutes("1"), 1);
  assert.equal(parseDurationMinutes("45"), 45);
  assert.equal(parseDurationMinutes("240"), 240);
  assert.equal(parseDurationMinutes("0"), null);
  assert.equal(parseDurationMinutes("-5"), null);
  assert.equal(parseDurationMinutes("241"), null);
  assert.equal(parseDurationMinutes("15.5"), null);
  assert.equal(parseDurationMinutes("abc"), null);
});

test("parseQrCheckInInput parses structured vqr1, JSON payload, and raw token without leaking token in errors", () => {
  const payload = encodeQrSessionPayload(activityId, sampleToken);
  assert.equal(payload, `vqr1:${activityId}:${sampleToken}`);

  const parsedPayload = parseQrCheckInInput(payload);
  assert.deepEqual(parsedPayload, { ok: true, activityId, qrToken: sampleToken, source: "payload" });

  const parsedJson = parseQrCheckInInput(JSON.stringify({ activityId, qrToken: sampleToken }));
  assert.deepEqual(parsedJson, { ok: true, activityId, qrToken: sampleToken, source: "payload" });

  const parsedRaw = parseQrCheckInInput(`  ${sampleToken}  `, activityId);
  assert.deepEqual(parsedRaw, { ok: true, activityId, qrToken: sampleToken, source: "raw" });

  const sixDigit = "482913";
  assert.deepEqual(parseQrCheckInInput(` ${sixDigit} `, activityId), {
    ok: true,
    activityId,
    qrToken: sixDigit,
    source: "raw",
  });
  assert.deepEqual(parseQrCheckInInput(encodeQrSessionPayload(activityId, sixDigit)), {
    ok: true,
    activityId,
    qrToken: sixDigit,
    source: "payload",
  });
  assert.deepEqual(parseQrCheckInInput(JSON.stringify({ activityId, qrToken: sixDigit })), {
    ok: true,
    activityId,
    qrToken: sixDigit,
    source: "payload",
  });
  assert.equal(parseQrCheckInInput("12345", activityId).ok, false);
  assert.equal(parseQrCheckInInput("1234567", activityId).ok, false);

  const missingActivity = parseQrCheckInInput(sampleToken, "");
  assert.equal(missingActivity.ok, false);
  if (!missingActivity.ok) assert.equal(missingActivity.error.includes(sampleToken), false);

  const tooShort = parseQrCheckInInput("short", activityId);
  assert.equal(tooShort.ok, false);

  const whitespaceToken = parseQrCheckInInput("token with spaces inside", activityId);
  assert.equal(whitespaceToken.ok, false);

  const unrelatedUrl = parseQrCheckInInput("https://evil.example/steal?x=1", activityId);
  assert.equal(unrelatedUrl.ok, false);
});

test("validateManualAttendanceInput enforces present/absent and 3..500 char reason", () => {
  assert.deepEqual(validateManualAttendanceInput("present", "  SV quên điện thoại  "), {
    ok: true,
    status: "present",
    reason: "SV quên điện thoại",
  });
  assert.deepEqual(validateManualAttendanceInput("absent", "Vắng không phép"), {
    ok: true,
    status: "absent",
    reason: "Vắng không phép",
  });
  assert.equal(validateManualAttendanceInput("unmarked", "Lý do hợp lệ").ok, false);
  assert.equal(validateManualAttendanceInput("present", "  ok ").ok, false);
  assert.equal(validateManualAttendanceInput("present", "a".repeat(501)).ok, false);
});

test("validateFinalizeOverrides allows blank defaults, rejects non-present, out-of-range, and duplicates", () => {
  const approved = [
    { id: reg1, attendanceStatus: "present" as const },
    { id: reg2, attendanceStatus: "absent" as const },
  ];

  const defaultResult = validateFinalizeOverrides(
    [
      { registrationId: reg1, hoursRaw: "  " },
      { registrationId: reg2, hoursRaw: "" },
    ],
    approved,
  );
  assert.deepEqual(defaultResult, { ok: true, studentHours: null });

  const overrideResult = validateFinalizeOverrides(
    [{ registrationId: reg1, hoursRaw: "3.5" }],
    approved,
  );
  assert.deepEqual(overrideResult, {
    ok: true,
    studentHours: [{ registrationId: reg1, hours: 3.5 }],
  });

  const nonPresentOverride = validateFinalizeOverrides(
    [{ registrationId: reg2, hoursRaw: "2" }],
    approved,
  );
  assert.equal(nonPresentOverride.ok, false);

  const overMaxOverride = validateFinalizeOverrides(
    [{ registrationId: reg1, hoursRaw: "101" }],
    approved,
  );
  assert.equal(overMaxOverride.ok, false);

  const negativeOverride = validateFinalizeOverrides(
    [{ registrationId: reg1, hoursRaw: "-1" }],
    approved,
  );
  assert.equal(negativeOverride.ok, false);

  const duplicateOverride = validateFinalizeOverrides(
    [
      { registrationId: reg1, hoursRaw: "2" },
      { registrationId: reg1, hoursRaw: "3" },
    ],
    approved,
  );
  assert.equal(duplicateOverride.ok, false);
});

test("evaluateFinalizationReadiness checks status, start time, open QR sessions, and pending registrations", () => {
  const pastStart = "2026-12-01T07:00:00+07:00";
  const futureStart = "2026-12-20T07:00:00+07:00";
  const nowMs = Date.parse("2026-12-04T12:00:00+07:00");

  const ready = evaluateFinalizationReadiness({
    activity: { status: "open", startsAt: pastStart },
    sessions: [{ isOpen: false }],
    registrations: [
      { status: "approved", attendanceStatus: "present" },
      { status: "approved", attendanceStatus: "unmarked" },
      { status: "rejected", attendanceStatus: "unmarked" },
    ],
    nowMs,
  });
  assert.equal(ready.canFinalize, true);
  assert.equal(ready.blockingReasons.length, 0);
  assert.deepEqual(ready.counts, {
    approved: 2,
    pending: 0,
    present: 1,
    absent: 0,
    unmarked: 1,
    openSessions: 0,
  });

  const blockedAll = evaluateFinalizationReadiness({
    activity: { status: "draft", startsAt: futureStart },
    sessions: [{ isOpen: true }],
    registrations: [{ status: "pending", attendanceStatus: "unmarked" }],
    nowMs,
  });
  assert.equal(blockedAll.canFinalize, false);
  assert.equal(blockedAll.blockingReasons.length, 4);

  const readyEarlyAfterClosedQr = evaluateFinalizationReadiness({
    activity: { status: "open", startsAt: futureStart },
    sessions: [{ isOpen: false }],
    registrations: [{ status: "approved", attendanceStatus: "present" }],
    nowMs,
  });
  assert.equal(readyEarlyAfterClosedQr.canFinalize, true);

  const completed = evaluateFinalizationReadiness({
    activity: { status: "completed", startsAt: pastStart },
    sessions: [],
    registrations: [],
    nowMs,
  });
  assert.equal(completed.canFinalize, false);
  assert.equal(completed.blockingReasons.length, 1);
  assert.deepEqual(completed.checks.find(check => check.id === "status"), {
    id: "status", label: "Trạng thái hoạt động", passed: true, detail: "Đã chốt kết quả",
  });
});

test("attendanceStatusLabel and formatQrCameraError return readable Vietnamese messages", () => {
  assert.equal(attendanceStatusLabel("present"), "Có mặt");
  assert.equal(attendanceStatusLabel("absent"), "Vắng mặt");
  assert.equal(attendanceStatusLabel("unmarked"), "Chưa điểm danh");
  assert.equal(attendanceStatusLabel("unexpected"), "Chưa xác định");
  assert.match(formatQrCameraError("NotAllowedError"), /từ chối quyền/i);
  assert.match(formatQrCameraError("NotFoundError"), /Không tìm thấy camera/i);
  assert.match(formatQrCameraError("UnknownError"), /Không thể mở camera/i);
});

function makeActivity(id: string, title: string): Activity {
  return {
    id,
    title,
    description: "",
    category: "Cộng đồng",
    organizationName: "Đội tình nguyện",
    location: "Hội trường",
    startsAt: "2026-12-01T07:00:00+07:00",
    endsAt: "2026-12-01T11:00:00+07:00",
    registrationDeadline: "2026-11-30T17:00:00+07:00",
    capacity: 50,
    approvedCount: 10,
    expectedHours: 4,
    status: "open",
  };
}

test("parseActivitySelectorQuery bounds page and search while preserving selected activity", () => {
  assert.ok(ORGANIZER_SELECTOR_PAGE_SIZE >= 12 && ORGANIZER_SELECTOR_PAGE_SIZE <= 20);

  assert.deepEqual(
    parseActivitySelectorQuery({
      activity: `  ${activityId}  `,
      activityPage: "2",
      activitySearch: `  mùa   hè ${"x".repeat(120)}`,
    }),
    {
      selectedActivity: activityId,
      activityPage: 2,
      activitySearch: `mùa   hè ${"x".repeat(91)}`,
    },
  );

  assert.deepEqual(
    parseActivitySelectorQuery({
      activity: ["ignored"],
      activityPage: "0",
      activitySearch: "   ",
    }),
    {
      selectedActivity: "",
      activityPage: 1,
      activitySearch: "",
    },
  );

  assert.equal(parseActivitySelectorQuery({ activityPage: "999999" }).activityPage, 1);
  assert.equal(parseActivitySelectorQuery({ activityPage: "99999" }).activityPage, 99999);
});

test("buildOrganizerAttendanceHref retains selected activity and search across pagination", () => {
  assert.equal(buildOrganizerAttendanceHref({}), "/ban-to-chuc/diem-danh");
  assert.equal(
    buildOrganizerAttendanceHref({
      activity: activityId,
      activityPage: 2,
      activitySearch: "môi trường",
    }),
    `/ban-to-chuc/diem-danh?activity=${activityId}&activityPage=2&activitySearch=m%C3%B4i+tr%C6%B0%E1%BB%9Dng`,
  );
  assert.equal(
    buildOrganizerAttendanceHref({
      activity: activityId,
      activityPage: 1,
      activitySearch: "  ",
    }),
    `/ban-to-chuc/diem-danh?activity=${activityId}`,
  );
});

test("mergeSelectedActivityOption keeps selected activity present when paging past it", () => {
  const page2Items = [
    makeActivity(reg1, "Hoạt động 21"),
    makeActivity(reg2, "Hoạt động 22"),
  ];
  const offPageSelected = makeActivity(activityId, "Hoạt động 1 (trang 1)");

  const merged = mergeSelectedActivityOption(page2Items, offPageSelected);
  assert.deepEqual(
    merged.map((item) => item.id),
    [activityId, reg1, reg2],
  );

  const onPage = mergeSelectedActivityOption(page2Items, page2Items[1]);
  assert.deepEqual(
    onPage.map((item) => item.id),
    [reg1, reg2],
  );
});

test("filterAttendanceEligibleActivities keeps only started open/closed activities unless includeCompleted is true", () => {
  const nowMs = Date.parse("2026-12-12T16:00:00Z");
  const startedOpen = { ...makeActivity("1", "Started open"), status: "open" as const, startsAt: "2026-12-12T10:00:00Z" };
  const startedClosed = { ...makeActivity("2", "Started closed"), status: "closed" as const, startsAt: "2026-12-12T16:00:00Z" };
  const futureOpen = { ...makeActivity("3", "Future open"), status: "open" as const, startsAt: "2026-12-17T07:30:00+07:00" };
  const draft = { ...makeActivity("4", "Draft"), status: "draft" as const, startsAt: "2026-12-12T10:00:00Z" };
  const cancelled = { ...makeActivity("5", "Cancelled"), status: "cancelled" as const, startsAt: "2026-12-12T10:00:00Z" };
  const completed = { ...makeActivity("6", "Completed"), status: "completed" as const, startsAt: "2026-12-10T10:00:00Z" };

  const activeOnly = filterAttendanceEligibleActivities(
    [startedOpen, startedClosed, futureOpen, draft, cancelled, completed],
    nowMs,
    false,
  );
  assert.deepEqual(activeOnly.map((a) => a.id), ["1", "2"]);

  const withCompleted = filterAttendanceEligibleActivities(
    [startedOpen, startedClosed, futureOpen, draft, cancelled, completed],
    nowMs,
    true,
  );
  assert.deepEqual(withCompleted.map((a) => a.id), ["1", "2", "6"]);
});
