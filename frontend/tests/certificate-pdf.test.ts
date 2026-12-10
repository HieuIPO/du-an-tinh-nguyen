import assert from "node:assert/strict";
import test from "node:test";
import { BackendError, parseBackendPdf } from "../src/lib/api-response.ts";

const validPdf = new TextEncoder().encode("%PDF-1.7\n");
function response(bytes: Uint8Array, headers: Record<string, string> = {}) {
  return new Response(bytes as Uint8Array<ArrayBuffer>, { headers: { "content-type": "application/pdf", ...headers } });
}

test("PDF reader accepts bounded valid PDF with content type parameters", async () => {
  const read = await parseBackendPdf(response(validPdf, { "content-type": "application/pdf; charset=binary" }));
  assert.deepEqual(new Uint8Array(read), validPdf);
});

test("PDF reader rejects declared and streamed overflow, bad media type and signature", async () => {
  await assert.rejects(parseBackendPdf(response(validPdf, { "content-length": "100" }), 10), BackendError);
  await assert.rejects(parseBackendPdf(response(validPdf), 5), BackendError);
  await assert.rejects(parseBackendPdf(response(validPdf, { "content-type": "text/html" })), BackendError);
  await assert.rejects(parseBackendPdf(response(new TextEncoder().encode("HTML"))), BackendError);
  await assert.rejects(parseBackendPdf(response(new Uint8Array())), BackendError);
});
