import assert from "node:assert/strict";
import { test } from "node:test";
import { demoEnabled, parseRole, homeForRole, backendUrl, matchesText } from "../src/lib/foundation.ts";

test("preview chỉ development, mock, opt-in", () => {
  assert.equal(demoEnabled("development", "mock"), true);
  assert.equal(demoEnabled("production", "mock"), false);
  assert.equal(demoEnabled("development", "api"), false);
  assert.equal(demoEnabled(undefined, "mock"), false);
});
test("chỉ có đúng hai role", () => {
  assert.equal(parseRole("student"), "student");
  assert.equal(parseRole("organizer"), "organizer");
  for (const role of ["admin", "", undefined, "Student"]) assert.equal(parseRole(role), null);
});
test("đích điều hướng role là path cố định", () => {
  assert.equal(homeForRole("student"), "/sinh-vien/hoat-dong");
  assert.equal(homeForRole("organizer"), "/ban-to-chuc/tong-quan");
});
test("tìm tiếng Việt có và không dấu", () => {
  assert.equal(matchesText("Ngày Chủ nhật xanh Đồng Tháp", "dong thap"), true);
  assert.equal(matchesText("Hiến máu nhân đạo", "HIẾN MÁU"), true);
  assert.equal(matchesText("Hiến máu", "mùa thi"), false);
  assert.equal(matchesText("Hoạt động", ""), true);
});
test("URL backend giới hạn protocol và path API", () => {
  assert.equal(backendUrl("http://localhost:5000", "/api/v1/activities"), "http://localhost:5000/api/v1/activities");
  assert.throws(() => backendUrl("javascript:alert(1)", "/api/v1/activities"));
  assert.throws(() => backendUrl("https://api.example.test", "https://evil.test"));
  assert.throws(() => backendUrl("https://api.example.test", "/api/v1/../secrets"));
});
