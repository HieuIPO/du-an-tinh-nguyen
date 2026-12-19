import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateActivityRegistrationState,
  registrationListPath,
  registrationStatusPath,
} from "../src/lib/workflow-path.ts";

const id = "b386ce54-f664-474c-aec9-2922d566e6f8";
const futureDeadline = "2099-01-01T00:00:00Z";
const pastDeadline = "2000-01-01T00:00:00Z";
const nowMs = Date.parse("2026-12-04T14:00:00Z");

const baseActivity = {
  status: "open" as const,
  registrationDeadline: futureDeadline,
  approvedCount: 1,
  capacity: 10,
};

test("registration endpoints use only validated GUID path segments", () => {
  assert.equal(registrationStatusPath(id), `/api/v1/registrations/${id}/status`);
  assert.equal(registrationListPath(id), `/api/v1/activities/${id}/registrations`);
  assert.throws(() => registrationStatusPath("../../me"));
  assert.throws(() => registrationListPath("x?mineOnly=false"));
});

test("demo mode disables registration actions regardless of activity state", () => {
  const result = evaluateActivityRegistrationState({
    activity: baseActivity,
    registration: null,
    isDemo: true,
    nowMs,
  });
  assert.deepEqual(result, {
    kind: "demo",
    message: "Đăng ký đang tắt trong bản xem trước; chưa có dữ liệu nào được gửi.",
  });
});

test("existing pending, approved, or rejected registration hides register button even when closed or full", () => {
  const pending = evaluateActivityRegistrationState({
    activity: { ...baseActivity, status: "closed", approvedCount: 10 },
    registration: { status: "pending", decisionReason: "   " },
    isDemo: false,
    nowMs,
  });
  assert.equal(pending.kind, "registered");
  if (pending.kind === "registered") {
    assert.equal(pending.status, "pending");
    assert.equal(pending.statusLabel, "Chờ duyệt");
    assert.equal(pending.decisionReason, null);
  }

  const approved = evaluateActivityRegistrationState({
    activity: baseActivity,
    registration: { status: "approved", decisionReason: "  Đã xếp tổ 1  " },
    isDemo: false,
    nowMs,
  });
  assert.equal(approved.kind, "registered");
  if (approved.kind === "registered") {
    assert.equal(approved.status, "approved");
    assert.equal(approved.statusLabel, "Đã duyệt");
    assert.equal(approved.decisionReason, "Đã xếp tổ 1");
  }

  const rejected = evaluateActivityRegistrationState({
    activity: baseActivity,
    registration: { status: "rejected", decisionReason: "Không phù hợp lịch" },
    isDemo: false,
    nowMs,
  });
  assert.equal(rejected.kind, "registered");
  if (rejected.kind === "registered") {
    assert.equal(rejected.status, "rejected");
    assert.equal(rejected.statusLabel, "Đã từ chối");
    assert.equal(rejected.decisionReason, "Không phù hợp lịch");
  }
});

test("no registration on open activity with available slot allows initial registration", () => {
  const result = evaluateActivityRegistrationState({
    activity: baseActivity,
    registration: null,
    isDemo: false,
    nowMs,
  });
  assert.deepEqual(result, {
    kind: "can_register",
    isReapply: false,
    submitLabel: "Đăng ký tham gia",
  });
});

test("cancelled registration on open activity allows re-registration with reapply label", () => {
  const result = evaluateActivityRegistrationState({
    activity: baseActivity,
    registration: { status: "cancelled", decisionReason: null },
    isDemo: false,
    nowMs,
  });
  assert.deepEqual(result, {
    kind: "can_register",
    isReapply: true,
    submitLabel: "Đăng ký lại",
  });
});

test("closed, expired, or full activity blocks registration when not already registered", () => {
  const closed = evaluateActivityRegistrationState({
    activity: { ...baseActivity, status: "closed" },
    registration: null,
    isDemo: false,
    nowMs,
  });
  assert.equal(closed.kind, "unavailable");

  const expired = evaluateActivityRegistrationState({
    activity: { ...baseActivity, registrationDeadline: pastDeadline },
    registration: { status: "cancelled", decisionReason: null },
    isDemo: false,
    nowMs,
  });
  assert.equal(expired.kind, "unavailable");

  const full = evaluateActivityRegistrationState({
    activity: { ...baseActivity, approvedCount: 10, capacity: 10 },
    registration: null,
    isDemo: false,
    nowMs,
  });
  assert.equal(full.kind, "unavailable");
});

test("cancelled activity returns specific unavailable message even with cancelled registration", () => {
  const withoutRegistration = evaluateActivityRegistrationState({
    activity: { ...baseActivity, status: "cancelled" },
    registration: null,
    isDemo: false,
    nowMs,
  });
  assert.deepEqual(withoutRegistration, {
    kind: "unavailable",
    message: "Hoạt động này đã bị Ban tổ chức hủy nên không còn mở đăng ký.",
  });

  const withCancelledRegistration = evaluateActivityRegistrationState({
    activity: { ...baseActivity, status: "cancelled" },
    registration: { status: "cancelled", decisionReason: null },
    isDemo: false,
    nowMs,
  });
  assert.deepEqual(withCancelledRegistration, {
    kind: "unavailable",
    message: "Hoạt động này đã bị Ban tổ chức hủy nên không còn mở đăng ký.",
  });
});
