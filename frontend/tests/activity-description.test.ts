import assert from "node:assert/strict";
import test from "node:test";
import {
  activitySummary,
  parseActivityDescription,
  serializeActivityDescription,
} from "../src/lib/activity-description.ts";

test("plain legacy description parses without structured sections", () => {
  const raw = "Hỗ trợ tiếp đón và hướng dẫn người hiến máu tại sảnh đa năng.";
  const parsed = parseActivityDescription(raw);

  assert.equal(parsed.hasStructuredSections, false);
  assert.equal(parsed.summary, raw);
  assert.deepEqual(parsed.tasks, []);
  assert.deepEqual(parsed.benefits, []);
  assert.deepEqual(parsed.notes, []);
  assert.equal(activitySummary(raw), raw);
});

test("serializeActivityDescription and parseActivityDescription round-trip all sections", () => {
  const serialized = serializeActivityDescription({
    summary: "  Chiến dịch dọn vệ sinh khuôn viên trường.  ",
    tasksText: "- Thu gom rác tái chế\n• Trồng thêm cây xanh\n\n  Quét dọn sân trường ",
    benefitsText: "Cộng 4 giờ tình nguyện\n- Giấy chứng nhận tham gia",
    notesText: "1. Mặc áo đoàn\nMang theo bình nước cá nhân",
  });

  const parsed = parseActivityDescription(serialized);
  assert.equal(parsed.hasStructuredSections, true);
  assert.equal(parsed.summary, "Chiến dịch dọn vệ sinh khuôn viên trường.");
  assert.deepEqual(parsed.tasks, [
    "Thu gom rác tái chế",
    "Trồng thêm cây xanh",
    "Quét dọn sân trường",
  ]);
  assert.deepEqual(parsed.benefits, [
    "Cộng 4 giờ tình nguyện",
    "Giấy chứng nhận tham gia",
  ]);
  assert.deepEqual(parsed.notes, [
    "Mặc áo đoàn",
    "Mang theo bình nước cá nhân",
  ]);
  assert.equal(activitySummary(serialized), "Chiến dịch dọn vệ sinh khuôn viên trường.");
});

test("partial sections omit empty blocks and preserve populated ones", () => {
  const serialized = serializeActivityDescription({
    summary: "Giới thiệu ngắn.",
    tasksText: "   \n ",
    benefitsText: "",
    notesText: "Đến trước 15 phút",
  });

  assert.equal(serialized.includes("[Nội dung công việc]"), false);
  assert.equal(serialized.includes("[Quyền lợi khi tham gia]"), false);
  assert.equal(serialized.includes("[Lưu ý]"), true);

  const parsed = parseActivityDescription(serialized);
  assert.equal(parsed.hasStructuredSections, true);
  assert.deepEqual(parsed.tasks, []);
  assert.deepEqual(parsed.benefits, []);
  assert.deepEqual(parsed.notes, ["Đến trước 15 phút"]);
});
