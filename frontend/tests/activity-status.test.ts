import test from "node:test";
import assert from "node:assert/strict";
import { activityStatusLabel } from "../src/lib/activity-status.ts";

test("organizer-only draft and cancelled states have readable labels", () => {
  assert.equal(activityStatusLabel("draft"), "Bản nháp");
  assert.equal(activityStatusLabel("cancelled"), "Đã hủy");
});

test("unknown backend status does not render empty or misleading label", () => {
  assert.equal(activityStatusLabel("unexpected" as "open"), "Không rõ trạng thái");
});
