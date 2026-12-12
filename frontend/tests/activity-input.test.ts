import assert from "node:assert/strict";
import test from "node:test";
import { allowedActivityTransitions, localDateTimeInVietnam, parseActivityInput, vietnamDateTimeToIso } from "../src/lib/activity-input.ts";

const values = { title: "Ngày xanh", description: "Dọn vệ sinh", category: "Môi trường", location: "Hà Nội", startsAt: "2027-01-03T08:00", endsAt: "2027-01-03T12:00", registrationDeadline: "2027-01-02T18:00", capacity: "40", expectedHours: "4", status: "draft" };
function form(changes: Record<string, string> = {}) { return Object.entries({ ...values, ...changes }).reduce((data, [key, value]) => { data.set(key, value); return data; }, new FormData()); }
test("valid fields serialize Vietnam civil time independent of host timezone", () => { const result = parseActivityInput(form()); assert.equal(result.ok, true); if (result.ok) { assert.equal(result.value.startsAt, "2027-01-03T01:00:00.000Z"); assert.equal(result.value.capacity, 40); } assert.equal(vietnamDateTimeToIso("2027-02-30T08:00"), null); assert.equal(localDateTimeInVietnam("2027-01-03T01:00:00Z"), "2027-01-03T08:00"); });
test("invalid lengths, numbers and intervals rejected", () => {
  const invalidCases: Record<string, string>[] = [{ title: "hi" }, { title: "x".repeat(201) }, { expectedHours: "1000" }, { category: "" }, { location: " ".repeat(3) }, { description: "x".repeat(4001) }, { capacity: "1.5" }, { capacity: "10001" }, { expectedHours: "0" }, { endsAt: values.startsAt }, { registrationDeadline: "2027-01-04T00:00" }, { startsAt: "2027-13-01T08:00" }];
  for (const changes of invalidCases) assert.equal(parseActivityInput(form(changes)).ok, false, JSON.stringify(changes));
});
test("only supported transitions exposed", () => { assert.deepEqual(allowedActivityTransitions("draft"), ["open", "closed", "cancelled"]); assert.deepEqual(allowedActivityTransitions("open"), ["closed", "cancelled"]); assert.deepEqual(allowedActivityTransitions("closed"), ["open", "cancelled"]); assert.deepEqual(allowedActivityTransitions("completed"), []); });
