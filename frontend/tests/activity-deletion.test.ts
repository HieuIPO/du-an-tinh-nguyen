import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { activityDeletionCheckPath, parseDeletionCheck, canConfirmDeletion } from "../src/lib/activity-deletion.ts";
import { removeIndexedActivityMetadata } from "../src/lib/deletion-metadata.ts";
import { parseBackendNoContent, BackendError } from "../src/lib/api-response.ts";

test("delete acknowledgement requires exact HTTP 204 before any cleanup", async () => {
  await parseBackendNoContent(new Response(null, { status: 204 }), 204);
  await assert.rejects(() => parseBackendNoContent(new Response("{}", { status: 200 }), 204),
    (error: unknown) => error instanceof BackendError && error.status === 502);
});

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const check = { activityId: id, title: "Tình nguyện", canDelete: true, registrationCount: 0, sessionCount: 0, auditCount: 0, feedbackCount: 0, notificationCount: 0, recordedHoursCount: 0, blockers: [] };

test("deletion preview validates every count, blocker, candidate and identifier before enabling irreversible action", () => {
  assert.equal(activityDeletionCheckPath(id), `/api/v1/activities/${id}/deletion-check`);
  assert.throws(() => activityDeletionCheckPath("../users"));
  assert.deepEqual(parseDeletionCheck(check, id), check);
  assert.equal(canConfirmDeletion(parseDeletionCheck(check, id), "draft"), true);
  assert.equal(canConfirmDeletion(parseDeletionCheck(check, id), "cancelled"), true);
  assert.equal(canConfirmDeletion(parseDeletionCheck(check, id), "open"), false);
  for (const invalid of [{ ...check, registrationCount: -1 }, { ...check, sessionCount: undefined }, { ...check, activityId: "other" }, { ...check, blockers: [3] }, { ...check, canDelete: "true" }]) {
    assert.equal(parseDeletionCheck(invalid, id), null);
  }
  assert.equal(canConfirmDeletion(parseDeletionCheck({ ...check, blockers: ["Có dữ liệu"] }, id), "draft"), false);
  assert.equal(canConfirmDeletion(parseDeletionCheck({ ...check, auditCount: 1 }, id), "draft"), false);
});

test("metadata cleanup preserves other entries, never unlinks shared or foreign cover files", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "activity-delete-"));
  try {
    const owned = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg";
    const shared = "cccccccc-cccc-4ccc-8ccc-cccccccccccc.jpg";
    await writeFile(path.join(dir, owned), "owned");
    await writeFile(path.join(dir, shared), "shared");
    await writeFile(path.join(dir, "activity-cancel-reasons.json"), JSON.stringify({ [id]: "reason", other: "keep" }));
    await writeFile(path.join(dir, "covers.json"), JSON.stringify({ [id]: `/api/uploads/activity-cover/${owned}`, other: `/api/uploads/activity-cover/${shared}`, second: `/api/uploads/activity-cover/${shared}` }));
    assert.deepEqual(await removeIndexedActivityMetadata(dir, id), []);
    assert.deepEqual(JSON.parse(await readFile(path.join(dir, "activity-cancel-reasons.json"), "utf8")), { other: "keep" });
    assert.deepEqual(JSON.parse(await readFile(path.join(dir, "covers.json"), "utf8")), { other: `/api/uploads/activity-cover/${shared}`, second: `/api/uploads/activity-cover/${shared}` });
    await assert.rejects(readFile(path.join(dir, owned)));
    assert.equal(await readFile(path.join(dir, shared), "utf8"), "shared");
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("corrupt index never clobbers other metadata and yields warning", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "activity-delete-"));
  try {
    await writeFile(path.join(dir, "covers.json"), "not json");
    const warnings = await removeIndexedActivityMetadata(dir, id);
    assert.ok(warnings.length > 0);
    assert.equal(await readFile(path.join(dir, "covers.json"), "utf8"), "not json");
  } finally { await rm(dir, { recursive: true, force: true }); }
});
