import type { ActivityStatus } from "../types/domain";

const labels: Record<ActivityStatus, string> = {
  draft: "Bản nháp",
  open: "Đang nhận đăng ký",
  closed: "Đã đóng đăng ký",
  completed: "Đã kết thúc",
  cancelled: "Đã hủy",
};

export function activityStatusLabel(status: ActivityStatus): string {
  return Object.hasOwn(labels, status) ? labels[status] : "Không rõ trạng thái";
}
