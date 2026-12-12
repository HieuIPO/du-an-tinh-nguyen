import type { Activity, SessionUser } from "@/types/domain";
import type { Role } from "@/lib/foundation";

/** Chỉ dùng trong preview phát triển; không phải dữ liệu của trường. */
export const demoUsers: Record<Role, SessionUser> = {
  student: { id: "demo-student", fullName: "Nguyễn Minh Hiếu", role: "student" },
  organizer: { id: "demo-organizer", fullName: "Nguyễn Minh Tuấn", role: "organizer", organizationName: "Đoàn Trường Đại học Đồng Tháp" },
};
export const activities: Activity[] = [
  { id: "chu-nhat-xanh", title: "Chủ nhật xanh – Vì môi trường xanh", category: "Môi trường",
    description: "Cùng ra quân dọn vệ sinh, thu gom rác và chăm sóc cây xanh trong khuôn viên trường, góp phần xây dựng môi trường học tập xanh – sạch – đẹp.",
    organizationName: "Đoàn Trường Đại học Đồng Tháp", location: "Khuôn viên Trường Đại học Đồng Tháp", startsAt: "2026-12-14T07:00:00+07:00", endsAt: "2026-12-14T11:30:00+07:00", registrationDeadline: "2026-12-13T23:59:00+07:00", capacity: 100, approvedCount: 68, expectedHours: 4, status: "open" },
  { id: "hien-mau", title: "Ngày hội hiến máu nhân đạo", category: "Sức khỏe",
    description: "Tham gia hỗ trợ ngày hội hiến máu tình nguyện, cùng chung tay mang đến sự sống cho người bệnh và lan tỏa tinh thần nhân ái.",
    organizationName: "Đoàn Trường Đại học Đồng Tháp", location: "Nhà đa năng – Trường Đại học Đồng Tháp", startsAt: "2026-12-17T07:30:00+07:00", endsAt: "2026-12-17T11:30:00+07:00", registrationDeadline: "2026-12-16T17:00:00+07:00", capacity: 150, approvedCount: 120, expectedHours: 4, status: "open" },
  { id: "tiep-suc", title: "Tiếp sức mùa thi 2027", category: "Giáo dục",
    description: "Hỗ trợ thí sinh và người nhà trong kỳ thi, hướng dẫn địa điểm, hỗ trợ thông tin và tiếp nước tại các điểm thi.",
    organizationName: "Đoàn Trường Đại học Đồng Tháp", location: "Các điểm thi tại TP. Cao Lãnh", startsAt: "2027-01-02T06:30:00+07:00", endsAt: "2027-01-05T16:00:00+07:00", registrationDeadline: "2026-12-30T17:00:00+07:00", capacity: 150, approvedCount: 85, expectedHours: 16, status: "open" },
  { id: "trong-cay", title: "Trồng cây vì một Việt Nam xanh", category: "Môi trường",
    description: "Cùng trồng cây và chăm sóc mảng xanh ở địa phương.", organizationName: "Đoàn Trường Đại học Đồng Tháp", location: "Xã Mỹ Trà, TP. Cao Lãnh", startsAt: "2026-11-23T07:00:00+07:00", endsAt: "2026-11-23T11:30:00+07:00", registrationDeadline: "2026-11-22T17:00:00+07:00", capacity: 100, approvedCount: 95, expectedHours: 4, status: "completed" },
];
