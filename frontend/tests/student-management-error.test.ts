import test from "node:test";
import assert from "node:assert/strict";
import { BackendError } from "../src/lib/api-response.ts";
import { studentManagementLoadError } from "../src/lib/student-management-error.ts";

test("404 explains that student management API is not deployed", () => {
  assert.equal(
    studentManagementLoadError(new BackendError(404, "Not Found")),
    "API quản lý sinh viên chưa được triển khai trên máy chủ. Hãy cập nhật backend rồi thử lại.",
  );
});

test("other failures show a safe retry message without backend internals", () => {
  assert.equal(
    studentManagementLoadError(new BackendError(500, "SQL table Users missing private details")),
    "Chưa tải được danh sách sinh viên. Hãy thử tải lại sau.",
  );
  assert.equal(
    studentManagementLoadError(new Error("secret internal detail")),
    "Chưa tải được danh sách sinh viên. Hãy thử tải lại sau.",
  );
});
