import test from "node:test";
import assert from "node:assert/strict";
import { registrationStatusPath, registrationListPath } from "../src/lib/workflow-path.ts";

const id = "b386ce54-f664-474c-aec9-2922d566e6f8";
test("registration endpoints use only validated GUID path segments", () => {
  assert.equal(registrationStatusPath(id), `/api/v1/registrations/${id}/status`);
  assert.equal(registrationListPath(id), `/api/v1/activities/${id}/registrations`);
  assert.throws(() => registrationStatusPath("../../me"));
  assert.throws(() => registrationListPath("x?mineOnly=false"));
});
