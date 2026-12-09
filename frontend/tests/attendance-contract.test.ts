import test from "node:test";
import assert from "node:assert/strict";
import {
  attendanceAuditHistoryPath,
  attendanceSessionsPath,
  checkInPath,
  closeAttendanceSessionPath,
  finalizeActivityPath,
  manualAttendancePath,
  myHistoryPath,
  myRegistrationsPath,
} from "../src/lib/attendance-contract.ts";

const validId = "b386ce54-f664-474c-aec9-2922d566e6f8";

test("attendance and finalization endpoints validate GUID path segments", () => {
  assert.equal(attendanceSessionsPath(validId), `/api/v1/activities/${validId}/attendance-sessions`);
  assert.equal(closeAttendanceSessionPath(validId), `/api/v1/attendance-sessions/${validId}/close`);
  assert.equal(manualAttendancePath(validId), `/api/v1/registrations/${validId}/attendance`);
  assert.equal(attendanceAuditHistoryPath(validId), `/api/v1/registrations/${validId}/attendance-history`);
  assert.equal(finalizeActivityPath(validId), `/api/v1/activities/${validId}/finalize`);
  assert.equal(checkInPath(), "/api/v1/attendance/check-in");
  assert.equal(myHistoryPath(), "/api/v1/me/history");
  assert.equal(myRegistrationsPath(), "/api/v1/me/registrations");
});

test("attendance path helpers reject traversal, query strings, and malformed GUIDs", () => {
  const badIds = ["", "not-a-guid", "../../me", `${validId}?mineOnly=false`, `${validId}/extra`, "1234"];
  for (const bad of badIds) {
    assert.throws(() => attendanceSessionsPath(bad));
    assert.throws(() => closeAttendanceSessionPath(bad));
    assert.throws(() => manualAttendancePath(bad));
    assert.throws(() => attendanceAuditHistoryPath(bad));
    assert.throws(() => finalizeActivityPath(bad));
  }
});
