import test from "node:test";
import assert from "node:assert/strict";
import type { Activity } from "../src/types/domain.ts";
import { summarizeOrganizerActivities, paginateRows } from "../src/lib/organizer-real-data.ts";

const activity = (id: string, status: Activity["status"], startsAt: string, approvedCount = 0): Activity => ({
  id, title: id, description: "", category: "Môi trường", organizationName: "CLB", location: "Trường",
  startsAt, endsAt: "2026-12-25T12:00:00+07:00", registrationDeadline: "2026-12-20T12:00:00+07:00",
  capacity: 10, approvedCount, expectedHours: 2, status,
});

test("overview derives only real activities and gives empty groups when SQL returns none", () => {
  const summary = summarizeOrganizerActivities([], {}, Date.parse("2026-12-13T12:00:00+07:00"));
  assert.deepEqual(summary, { total: 0, approved: 0, expectedHours: 0, open: 0, upcoming: [], pending: [], pendingTotal: 0, finalize: [] });
});

test("overview counts all provided pages consistently and never treats completed/cancelled as unfinished", () => {
  const rows = [
    activity("future", "open", "2026-12-20T08:00:00+07:00", 2),
    activity("overdue", "closed", "2026-12-12T08:00:00+07:00", 1),
    activity("done", "completed", "2026-12-11T08:00:00+07:00", 3),
    activity("cancelled", "cancelled", "2026-12-10T08:00:00+07:00", 4),
  ];
  const result = summarizeOrganizerActivities(rows, { future: 2, overdue: 1 }, Date.parse("2026-12-13T12:00:00+07:00"));
  assert.equal(result.total, 4);
  assert.equal(result.approved, 10);
  assert.equal(result.open, 1);
  assert.deepEqual(result.upcoming.map((a) => a.id), ["future"]);
  assert.deepEqual(result.finalize.map((a) => a.id), ["overdue"]);
  assert.deepEqual(result.pending, [{ activity: rows[0], count: 2 }, { activity: rows[1], count: 1 }]);
  assert.equal(result.pendingTotal, 3);
});

test("pagination actually slices rows and clamps stale page when activity changes", () => {
  assert.deepEqual(paginateRows([1, 2, 3, 4, 5], 2, 2), { items: [3, 4], page: 2, pages: 3, from: 3, to: 4 });
  assert.deepEqual(paginateRows([9], 2, 10), { items: [9], page: 1, pages: 1, from: 1, to: 1 });
  assert.deepEqual(paginateRows([], 1, 10), { items: [], page: 1, pages: 1, from: 0, to: 0 });
});
