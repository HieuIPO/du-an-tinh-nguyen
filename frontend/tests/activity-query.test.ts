import test from "node:test";
import assert from "node:assert/strict";
import { activityListPath, activityDetailPath } from "../src/lib/activity-query.ts";

test("search/category are encoded and bounded for activity list", () => {
  const path = activityListPath({ page: 2, search: "hiến máu & học bổng", category: "Môi trường" }, "student");
  const url = new URL(path, "https://example.test");
  assert.equal(url.pathname, "/api/v1/activities");
  assert.equal(url.searchParams.get("search"), "hiến máu & học bổng");
  assert.equal(url.searchParams.get("category"), "Môi trường");
  assert.equal(url.searchParams.get("page"), "2");
  assert.equal(url.searchParams.get("mineOnly"), null);
});

test("organizer query always scopes management list to own unit", () => {
  assert.match(activityListPath({}, "organizer"), /mineOnly=true/);
});

test("invalid pagination is clamped and overly long input limited", () => {
  const url = new URL(activityListPath({ page: -5, pageSize: 1000, search: "a".repeat(150) }, "student"), "https://example.test");
  assert.equal(url.searchParams.get("page"), "1");
  assert.equal(url.searchParams.get("pageSize"), "50");
  assert.equal(url.searchParams.get("search")?.length, 100);
});

test("detail path only accepts GUIDs to avoid arbitrary path injection", () => {
  assert.equal(activityDetailPath("1c76f527-7864-4704-a42f-c552ba6035b8"), "/api/v1/activities/1c76f527-7864-4704-a42f-c552ba6035b8");
  assert.throws(() => activityDetailPath("../../auth/me"));
});
