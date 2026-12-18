import test from "node:test";
import assert from "node:assert/strict";
import { isSameOrigin, parseAuthMe, parseAuthTokens, sessionCookieOptions } from "../src/lib/auth-contract.ts";

test("validated backend identity maps organization without using a client role cookie", () => {
  const user = parseAuthMe({ id: "b386ce54-f664-474c-aec9-2922d566e6f8", fullName: "Hiếu", role: "organizer", organizationId: "c1", organizationName: "CLB" });
  assert.ok(user);
  assert.equal(user.role, "organizer");
  assert.equal(user.organizationId, "c1");
});

test("unknown or malformed auth/me response fails closed", () => {
  assert.equal(parseAuthMe({ id: "1", fullName: "Fake", role: "admin" }), null);
  assert.equal(parseAuthMe({ id: "1", fullName: "Fake", role: "student" }), null);
  assert.equal(parseAuthMe({ id: "b386ce54-f664-474c-aec9-2922d566e6f8", fullName: "", role: "student" }), null);
});

test("real session cookies are HttpOnly and Secure in production", () => {
  const prod = sessionCookieOptions("production", 3600);
  assert.equal(prod.httpOnly, true);
  assert.equal(prod.secure, true);
  assert.equal(prod.sameSite, "lax");
  assert.equal(prod.path, "/");
  assert.equal(sessionCookieOptions("development", 3600).secure, false);
});

test("mutations accept only exact same-origin browser requests", () => {
  assert.equal(isSameOrigin("https://volunteer.example", "https://volunteer.example"), true);
  assert.equal(isSameOrigin("http://volunteer.example", "https://volunteer.example"), false);
  assert.equal(isSameOrigin("https://volunteer.example:3000", "https://volunteer.example"), false);
  assert.equal(isSameOrigin("https://evil.example", "https://volunteer.example"), false);
  assert.equal(isSameOrigin(null, "https://volunteer.example"), false);
  assert.equal(isSameOrigin("https://volunteer.example.evil", "https://volunteer.example"), false);
  assert.equal(isSameOrigin("https://volunteer.example/path", "https://volunteer.example"), false);
  assert.equal(isSameOrigin("https://volunteer.example@evil.example", "https://volunteer.example"), false);
  assert.equal(isSameOrigin("https://volunteer.example", "not-a-url"), false);
});

test("token response must include nonempty tokens and future expiry", () => {
  const valid = { accessToken: "access", refreshToken: "refresh", expiresAt: "2099-01-01T00:00:00+00:00" };
  assert.deepEqual(parseAuthTokens(valid), { ...valid, mustChangePassword: false });
  assert.deepEqual(parseAuthTokens({ ...valid, mustChangePassword: true }), { ...valid, mustChangePassword: true });
  assert.equal(parseAuthTokens({ ...valid, refreshToken: "" }), null);
  assert.equal(parseAuthTokens({ ...valid, expiresAt: "yesterday" }), null);
  assert.equal(parseAuthTokens({ ...valid, expiresAt: "2000-01-01T00:00:00Z" }), null);
});
