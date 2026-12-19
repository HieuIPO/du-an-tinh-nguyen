import assert from "node:assert/strict";
import test from "node:test";
import {
  computeAutoSelectPendingCodes,
  filterApprovalEligibleActivities,
  filterAttendanceReadyActivities,
  filterFeedbackEligibleActivities,
  filterReportEligibleActivities,
  isActivityOverdueWithPending,
} from "../src/lib/organizer-pipeline.ts";
import type { Activity } from "../src/types/domain.ts";

function makeActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: overrides.id ?? "1",
    title: overrides.title ?? "Hoạt động mẫu",
    description: "",
    category: "Cộng đồng",
    organizationName: "CLB Cộng đồng",
    location: "Hội trường",
    startsAt: "2026-12-17T07:30:00+07:00",
    endsAt: "2026-12-17T11:30:00+07:00",
    registrationDeadline: "2026-12-16T17:00:00+07:00",
    capacity: 10,
    approvedCount: 0,
    expectedHours: 4,
    status: "open",
    ...overrides,
  };
}

test("filterApprovalEligibleActivities keeps only open activities by default", () => {
  const items = [
    makeActivity({ id: "open", status: "open" }),
    makeActivity({ id: "closed", status: "closed" }),
    makeActivity({ id: "draft", status: "draft" }),
    makeActivity({ id: "cancelled", status: "cancelled" }),
    makeActivity({ id: "completed", status: "completed" }),
  ];

  assert.deepEqual(
    filterApprovalEligibleActivities(items).map((a) => a.id),
    ["open"],
  );
  assert.deepEqual(
    filterApprovalEligibleActivities(items, true).map((a) => a.id),
    ["open", "closed"],
  );
});

test("filterAttendanceReadyActivities includes started or full-approved activities", () => {
  const nowMs = Date.parse("2026-12-12T16:00:00Z");
  const items = [
    makeActivity({ id: "started", status: "open", startsAt: "2026-12-12T10:00:00Z", capacity: 40, approvedCount: 5 }),
    makeActivity({ id: "full-early", status: "open", startsAt: "2026-12-20T10:00:00Z", capacity: 10, approvedCount: 10 }),
    makeActivity({ id: "future-not-full", status: "open", startsAt: "2026-12-20T10:00:00Z", capacity: 10, approvedCount: 8 }),
    makeActivity({ id: "draft", status: "draft", startsAt: "2026-12-12T10:00:00Z", capacity: 10, approvedCount: 10 }),
    makeActivity({ id: "cancelled", status: "cancelled", startsAt: "2026-12-12T10:00:00Z", capacity: 10, approvedCount: 10 }),
    makeActivity({ id: "completed", status: "completed", startsAt: "2026-12-01T10:00:00Z", capacity: 10, approvedCount: 10 }),
  ];

  assert.deepEqual(
    filterAttendanceReadyActivities(items, nowMs, false).map((a) => a.id),
    ["started", "full-early"],
  );
  assert.deepEqual(
    filterAttendanceReadyActivities(items, nowMs, true).map((a) => a.id),
    ["started", "full-early", "completed"],
  );
});

test("filterReportEligibleActivities keeps only completed activities", () => {
  const items = [
    makeActivity({ id: "open", status: "open" }),
    makeActivity({ id: "closed", status: "closed" }),
    makeActivity({ id: "completed", status: "completed" }),
    makeActivity({ id: "cancelled", status: "cancelled" }),
  ];
  assert.deepEqual(
    filterReportEligibleActivities(items).map((a) => a.id),
    ["completed"],
  );
});

test("filterFeedbackEligibleActivities keeps only occurred activities", () => {
  const nowMs = Date.parse("2026-12-12T16:00:00Z");
  const items = [
    makeActivity({ id: "completed", status: "completed", startsAt: "2026-11-22T08:00:00+07:00" }),
    makeActivity({ id: "started-open", status: "open", startsAt: "2026-12-12T10:00:00Z" }),
    makeActivity({ id: "future-open", status: "open", startsAt: "2026-12-20T10:00:00Z" }),
    makeActivity({ id: "cancelled", status: "cancelled", startsAt: "2026-12-08T10:00:00Z" }),
    makeActivity({ id: "draft", status: "draft", startsAt: "2026-12-08T10:00:00Z" }),
  ];
  assert.deepEqual(
    filterFeedbackEligibleActivities(items, nowMs).map((a) => a.id),
    ["completed", "started-open"],
  );
});

test("isActivityOverdueWithPending detects started open/closed activities with pending requests", () => {
  const nowMs = Date.parse("2026-12-12T16:00:00Z");
  assert.equal(isActivityOverdueWithPending({ status: "open", startsAt: "2026-12-12T10:00:00Z" }, 2, nowMs), true);
  assert.equal(isActivityOverdueWithPending({ status: "open", startsAt: "2026-12-12T10:00:00Z" }, 0, nowMs), false);
  assert.equal(isActivityOverdueWithPending({ status: "open", startsAt: "2026-12-20T10:00:00Z" }, 3, nowMs), false);
  assert.equal(isActivityOverdueWithPending({ status: "completed", startsAt: "2026-12-12T10:00:00Z" }, 3, nowMs), false);
});

test("computeAutoSelectPendingCodes selects earliest pending up to remaining capacity and supports partial fills", () => {
  const rows = [
    { code: "SV3", status: "pending", createdAtMs: 300 },
    { code: "SV1", status: "pending", createdAtMs: 100 },
    { code: "SV0", status: "approved", createdAtMs: 50 },
    { code: "SV2", status: "pending", createdAtMs: 200 },
  ];

  // Capacity 10, already approved 8 -> 2 slots left -> picks SV1, SV2
  assert.deepEqual(computeAutoSelectPendingCodes(rows, 10, 8), ["SV1", "SV2"]);

  // Capacity 10, already approved 0, only 3 pending -> selects all 3
  assert.deepEqual(computeAutoSelectPendingCodes(rows, 10, 0), ["SV1", "SV2", "SV3"]);
});
