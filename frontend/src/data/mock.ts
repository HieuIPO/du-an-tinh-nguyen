import type { Activity, SessionUser } from "@/types/domain";
import type { Role } from "@/lib/foundation";

export const demoUsers: Record<Role, SessionUser> = {
  student: { id: "demo-student", fullName: "Sinh viên mẫu", role: "student" },
  organizer: { id: "demo-organizer", fullName: "Ban tổ chức mẫu", role: "organizer", organizationName: "Đội tình nguyện sinh viên" },
};
export const activities: Activity[] = [
  {
    id: "chu-nhat-xanh", title: "Chủ nhật xanh — Cùng làm đẹp khuôn viên", category: "Môi trường",
    description: "Cùng thu gom rác, phân loại vật liệu và chăm sóc mảng xanh. Mang theo bình nước cá nhân; dụng cụ được chuẩn bị tại điểm tập trung.",
    organizationName: "Đội tình nguyện sinh viên", location: "Khuôn viên trường, cổng chính",
    startsAt: "2026-12-13T07:00:00+07:00", endsAt: "2026-12-13T11:00:00+07:00", registrationDeadline: "2026-12-12T17:00:00+07:00",
    capacity: 60, approvedCount: 38, expectedHours: 4, status: "open",
  },
  {
    id: "hien-mau", title: "Ngày hội hiến máu — Một giọt máu, nhiều hy vọng", category: "Cộng đồng",
    description: "Hỗ trợ hướng dẫn, tiếp đón và điều phối người tham gia ngày hội. Thông tin trong hoạt động này chỉ phục vụ minh họa giao diện.",
    organizationName: "Câu lạc bộ vì cộng đồng", location: "Sảnh nhà đa năng",
    startsAt: "2026-12-17T07:30:00+07:00", endsAt: "2026-12-17T11:30:00+07:00", registrationDeadline: "2026-12-16T17:00:00+07:00",
    capacity: 40, approvedCount: 25, expectedHours: 4, status: "open",
  },
  {
    id: "tiep-suc", title: "Tiếp sức mùa thi — Đồng hành cùng thí sinh", category: "Giáo dục",
    description: "Hỗ trợ chỉ đường, cung cấp thông tin và hướng dẫn tại các điểm đón tiếp. Lịch và số liệu đều là dữ liệu mẫu của nhóm.",
    organizationName: "Đội tình nguyện sinh viên", location: "Điểm hỗ trợ sinh viên",
    startsAt: "2026-12-20T07:00:00+07:00", endsAt: "2026-12-20T12:00:00+07:00", registrationDeadline: "2026-12-19T17:00:00+07:00",
    capacity: 30, approvedCount: 30, expectedHours: 5, status: "closed",
  },
];
