import test from "node:test";
import assert from "node:assert/strict";
import { notificationReadPath, notificationListPath } from "../src/lib/notification-path.ts";

test("inbox pagination is bounded", () => {
  assert.equal(notificationListPath(1), "/api/v1/me/notifications?page=1&pageSize=20");
  assert.equal(notificationListPath(-3), "/api/v1/me/notifications?page=1&pageSize=20");
});

test("mark-read path requires GUID, not an arbitrary URL", () => {
  const id = "b386ce54-f664-474c-aec9-2922d566e6f8";
  assert.equal(notificationReadPath(id), `/api/v1/me/notifications/${id}/read`);
  assert.throws(() => notificationReadPath("../auth/logout"));
});
