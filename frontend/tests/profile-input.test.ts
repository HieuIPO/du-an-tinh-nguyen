import test from "node:test";
import assert from "node:assert/strict";
import { profileInput } from "../src/lib/profile-input.ts";

test("profile input accepts bounded fields and trims optional values", () => {
  const data = new FormData();
  data.set("fullName", "  Nguyễn Văn A  "); data.set("className", "  23A "); data.set("faculty", "  CNTT  "); data.set("phoneNumber", " 0123456789 ");
  assert.deepEqual(profileInput(data), { fullName: "Nguyễn Văn A", className: "23A", faculty: "CNTT", phoneNumber: "0123456789" });
});

test("profile rejects invalid name, phone, overlong fields and untrusted file", () => {
  const data = new FormData(); data.set("fullName", "A");
  assert.equal(profileInput(data), null);
  data.set("fullName", "Bình"); data.set("phoneNumber", "123abc");
  assert.equal(profileInput(data), null);
  data.set("phoneNumber", ""); data.set("faculty", "a".repeat(101));
  assert.equal(profileInput(data), null);
  data.delete("faculty"); data.set("className", new File(["a"], "x.txt"));
  assert.equal(profileInput(data), null);
});
