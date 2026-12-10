import test from "node:test";
import assert from "node:assert/strict";
import { registrationStatusLabel } from "../src/lib/workflow-path.ts";

test("registration states have localized, distinct labels", () => {
  assert.equal(registrationStatusLabel("pending"), "Chờ duyệt");
  assert.equal(registrationStatusLabel("approved"), "Đã duyệt");
  assert.equal(registrationStatusLabel("rejected"), "Đã từ chối");
  assert.equal(registrationStatusLabel("cancelled"), "Đã hủy");
});
