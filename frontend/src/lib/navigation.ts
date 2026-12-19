import type { Role } from "./foundation";

export interface Module { slug: string; label: string; description: string; fields: string[] }
export const studentModules: Module[] = [
  { slug: "dang-ky", label: "Hoạt động của tôi", description: "Theo dõi đăng ký, kết quả duyệt và hoạt động đã tham gia.", fields: ["Hoạt động", "Ngày đăng ký", "Trạng thái", "Thao tác"] },
  { slug: "diem-danh", label: "Điểm danh QR", description: "Quét mã tại hoạt động sau khi đăng ký được duyệt.", fields: ["Hoạt động", "Phiên điểm danh", "Kết quả"] },
  { slug: "lich-su", label: "Lịch sử & số giờ", description: "Xem số giờ đã được Ban tổ chức xác nhận sau hoạt động.", fields: ["Hoạt động", "Ngày tham gia", "Kết quả", "Số giờ"] },
  { slug: "phan-hoi", label: "Phản hồi", description: "Đánh giá và góp ý cho các hoạt động bạn đã hoàn thành.", fields: ["Hoạt động", "Đánh giá", "Góp ý", "Ngày gửi"] },
  { slug: "thong-bao", label: "Thông báo", description: "Nhận cập nhật đăng ký, lịch hoạt động và kết quả tham gia.", fields: ["Nội dung", "Thời gian", "Trạng thái đọc"] },
  { slug: "phan-hoi", label: "Phản hồi", description: "Gửi đánh giá hoạt động sau khi hoàn thành và được xác nhận tham gia.", fields: ["Hoạt động", "Đánh giá", "Góp ý"] },
  { slug: "ho-so", label: "Hồ sơ cá nhân", description: "Thông tin sinh viên và các trường hồ sơ của bạn.", fields: ["Họ tên", "Mã sinh viên", "Lớp", "Khoa", "Số điện thoại"] },
];
export const organizerModules: Module[] = [
  { slug: "sinh-vien", label: "Quản lý sinh viên", description: "Nhập danh sách sinh viên từ file, gửi mật khẩu lần đầu và cấp lại mật khẩu.", fields: ["MSSV", "Họ tên", "Email", "Lớp / Khoa", "Trạng thái MK", "Thao tác"] },
  { slug: "dang-ky", label: "Duyệt đăng ký", description: "Xem danh sách và duyệt đăng ký cho hoạt động của đơn vị.", fields: ["Sinh viên", "Hoạt động", "Trạng thái", "Thao tác"] },
  { slug: "diem-danh", label: "Điểm danh & kết quả", description: "Mở phiên QR, xác nhận tham gia và chốt số giờ.", fields: ["Sinh viên", "Điểm danh", "Số giờ", "Xác nhận"] },
  { slug: "bao-cao", label: "Báo cáo & Excel", description: "Tổng hợp kết quả và xuất danh sách sau hoạt động.", fields: ["Hoạt động", "Được duyệt", "Có mặt", "Tổng giờ", "Xuất Excel"] },
  { slug: "phan-hoi", label: "Phản hồi", description: "Đọc góp ý của sinh viên đã được xác nhận tham gia.", fields: ["Hoạt động", "Đánh giá", "Góp ý", "Ngày gửi"] },
  { slug: "thong-bao", label: "Thông báo", description: "Thông tin đến sinh viên đăng ký hoạt động của đơn vị.", fields: ["Hoạt động", "Nội dung", "Thời gian gửi"] },
];
export function navigationFor(role: Role) {
  const prefix = role === "student" ? "/sinh-vien" : "/ban-to-chuc";
  const modules = role === "student" ? studentModules : organizerModules;
  const first = role === "student" ? [{ href: `${prefix}/hoat-dong`, label: "Khám phá hoạt động" }] : [
    { href: `${prefix}/tong-quan`, label: "Tổng quan" }, { href: `${prefix}/hoat-dong`, label: "Quản lý hoạt động" },
  ];
  return [...first, ...modules.map(m => ({ href: `${prefix}/${m.slug}`, label: m.label }))];
}
