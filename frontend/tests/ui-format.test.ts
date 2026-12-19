import assert from "node:assert/strict";
import { test } from "node:test";
import { filterAndSortActivities, filterSampleRows, participationPercent, timeLabel } from "../src/lib/ui-format.ts";

const sample = [
  { title: "Chủ nhật xanh", description: "Dọn vệ sinh", location: "Đồng Tháp", category: "Môi trường", startsAt: "2026-12-14T07:00:00+07:00" },
  { title: "Ngày hội hiến máu", description: "Hỗ trợ", location: "Hội trường", category: "Sức khỏe", startsAt: "2026-12-20T08:00:00+07:00" },
];

test("lọc hoạt động tiếng Việt theo nội dung và danh mục", () => {
  assert.deepEqual(filterAndSortActivities(sample, "dong thap", "Môi trường", "newest").map(a => a.title), ["Chủ nhật xanh"]);
  assert.equal(filterAndSortActivities(sample, "không có", "", "newest").length, 0);
});
test("sắp xếp theo ngày và giữ nguyên mảng đầu vào", () => {
  const result = filterAndSortActivities(sample, "", "", "soonest");
  assert.equal(result[0].title, "Chủ nhật xanh");
  assert.equal(sample[0].title, "Chủ nhật xanh");
  assert.equal(filterAndSortActivities(sample, "", "", "newest")[0].title, "Ngày hội hiến máu");
});
test("lọc mẫu đăng ký theo đúng hoạt động và trạng thái", () => {
  const rows = [{ activityId: "a", name: "Nguyễn An", status: "pending" }, { activityId: "b", name: "Lê Bình", status: "pending" }, { activityId: "a", name: "Trần Cường", status: "approved" }];
  assert.deepEqual(filterSampleRows(rows, "a", "pending", "nguyen").map(row => row.name), ["Nguyễn An"]);
  assert.deepEqual(filterSampleRows(rows, "b", "all", "").map(row => row.name), ["Lê Bình"]);
});
test("thanh sức chứa được kẹp trong phạm vi hợp lệ", () => {
  assert.equal(participationPercent(68, 100), 68);
  assert.equal(participationPercent(200, 100), 100);
  assert.equal(participationPercent(2, 0), 0);
});
test("giờ hiển thị theo múi giờ Việt Nam", () => {
  assert.equal(timeLabel("2026-12-14T07:00:00+07:00"), "07:00");
});
