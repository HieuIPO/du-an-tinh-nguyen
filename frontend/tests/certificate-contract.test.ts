import assert from "node:assert/strict";
import test from "node:test";
import { certificateAccessStatus, certificateFileBffPath, certificateFilePath, certificateIssueBffPath, certificateIssuePath, eligibleForCertificate, certificateDownloadName, isCertificateMetadata } from "../src/lib/certificate-contract.ts";

const id = "e6188907-6dc2-41e8-80af-afb6b65dc715";
test("certificate paths reject invalid IDs and use fixed endpoint shape", () => {
  assert.equal(certificateIssuePath(id), `/api/v1/registrations/${id}/certificate`);
  assert.equal(certificateFilePath(id), `/api/v1/certificates/${id}/file`);
  assert.equal(certificateIssueBffPath(id), `/api/registrations/${id}/certificate`);
  assert.equal(certificateFileBffPath(id), `/api/certificates/${id}/file`);
  assert.throws(() => certificateIssuePath("../../secrets"));
  assert.throws(() => certificateFilePath("00000000-0000-0000-0000-000000000000"));
  assert.equal(certificateDownloadName(id), `giay-xac-nhan-${id}.pdf`);
});

test("certificate BFF access fails closed and metadata never trusts arbitrary payload", () => {
  assert.equal(certificateAccessStatus(true, true, "student"), 403);
  assert.equal(certificateAccessStatus(false, false, "student"), 503);
  assert.equal(certificateAccessStatus(false, true, null), 401);
  assert.equal(certificateAccessStatus(false, true, "guest"), 403);
  assert.equal(certificateAccessStatus(false, true, "organizer"), null);
  assert.equal(certificateAccessStatus(false, true, "student"), null);
  assert.equal(isCertificateMetadata({ id, version: 1, sha256: "a".repeat(64) }), true);
  assert.equal(isCertificateMetadata({ id, version: 1, sha256: "BAD" }), false);
  assert.equal(isCertificateMetadata({ id: "../test", version: 1, sha256: "a".repeat(64) }), false);
});

test("only real completed present history with positive hours shows issuance", () => {
  assert.equal(eligibleForCertificate(false, "present", 2), true);
  assert.equal(eligibleForCertificate(true, "present", 2), false);
  assert.equal(eligibleForCertificate(false, "absent", 2), false);
  assert.equal(eligibleForCertificate(false, "present", 0), false);
  assert.equal(eligibleForCertificate(false, "present", Number.NaN), false);
});
