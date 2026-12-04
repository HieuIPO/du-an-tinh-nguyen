import test from "node:test";
import assert from "node:assert/strict";
import { BackendError, parseBackendJson, parseBackendNoContent, parseBackendFile } from "../src/lib/api-response.ts";

test("JSON API success parses the response", async () => {
  const result = await parseBackendJson<{ id: string }>(Response.json({ id: "a1" }));
  assert.deepEqual(result, { id: "a1" });
});

test("ProblemDetails keeps status and safe title for 409", async () => {
  await assert.rejects(
    () => parseBackendJson(Response.json({ title: "Đã đăng ký", detail: "Không ghi đè" }, { status: 409 })),
    (error: unknown) => error instanceof BackendError && error.status === 409 && error.message === "Đã đăng ký",
  );
});

test("invalid or non-JSON errors do not expose backend HTML", async () => {
  await assert.rejects(
    () => parseBackendJson(new Response("<script>internal</script>", { status: 503, headers: { "Content-Type": "text/html" } })),
    (error: unknown) => error instanceof BackendError && error.status === 503 && !error.message.includes("internal"),
  );
});

test("204 succeeds without parsing JSON; JSON parser rejects unexpected empty response", async () => {
  await parseBackendNoContent(new Response(null, { status: 204 }));
  await assert.rejects(() => parseBackendJson(new Response(null, { status: 204 })), BackendError);
});

test("file parser returns binary and filename without JSON parsing", async () => {
  const payload = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
  const result = await parseBackendFile(new Response(payload, {
    headers: { "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "content-disposition": "attachment; filename=report.xlsx" },
  }));
  assert.deepEqual(new Uint8Array(result.bytes), payload);
  assert.equal(result.filename, "report.xlsx");
});

test("file parser rejects unsafe server-provided filename", async () => {
  const result = await parseBackendFile(new Response(new Uint8Array([1]), {
    headers: { "content-disposition": 'attachment; filename="../../secret.xlsx"' },
  }));
  assert.equal(result.filename, "bao-cao.xlsx");
});
