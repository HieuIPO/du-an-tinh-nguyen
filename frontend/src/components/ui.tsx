import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { CalendarDays, Clock3, MapPin, UsersRound, Leaf, HeartPulse, GraduationCap, HandHeart, CircleCheck, CircleX, Hourglass, Bell, LayoutDashboard, ListChecks, ScanQrCode, ChartNoAxesColumn, MessageSquareText, Compass, Home, UserRound, Search, ArrowRight, Info } from "lucide-react";
import type { Activity } from "@/types/domain";
import { dateLabel, participationPercent, timeLabel } from "@/lib/ui-format";

export const navIcons: Record<string, LucideIcon> = {
  "Trang chủ": Home, "Khám phá": Compass, "Khám phá hoạt động": Compass, "Hoạt động của tôi": CalendarDays, "Lịch sử & số giờ": Clock3, "Điểm danh QR": ScanQrCode,
  "Tổng quan": LayoutDashboard, "Quản lý hoạt động": CalendarDays, "Duyệt đăng ký": ListChecks,
  "Điểm danh & kết quả": ScanQrCode, "Báo cáo & Excel": ChartNoAxesColumn, "Phản hồi": MessageSquareText,
  "Thông báo": Bell, "Hồ sơ cá nhân": UserRound,
};
export const categoryIcons: Record<string, LucideIcon> = { "Môi trường": Leaf, "Sức khỏe": HeartPulse, "Giáo dục": GraduationCap, "Cộng đồng": HandHeart };
export function Category({ name }: { name: string }) {
  const Icon = categoryIcons[name] ?? Leaf;
  return <span className="category"><Icon size={15} aria-hidden="true" />{name}</span>;
}
export function Status({ kind, children }: { kind: "success" | "warning" | "danger" | "muted"; children: React.ReactNode }) {
  const Icon = kind === "success" ? CircleCheck : kind === "warning" ? Hourglass : kind === "danger" ? CircleX : Info;
  return <span className={`status status-${kind}`}><Icon size={15} aria-hidden="true" />{children}</span>;
}
export function ActivityImage({ activity, className = "", priority = false, sizes }: { activity: Activity; className?: string; priority?: boolean; sizes?: string }) {
  const asset = activity.id === "hien-mau" ? "hien-mau.jpg" : activity.id === "tiep-suc" ? "tiep-suc-mua-thi.jpg" : "chu-nhat-xanh.jpg";
  const src = activity.coverImageUrl || `/volunteer/${asset}`;
  const responsiveSizes = sizes ?? (className === "detail-cover" ? "(max-width: 767px) 100vw, (max-width: 1200px) 60vw, 800px" : "(max-width: 360px) calc(100vw - 46px), (max-width: 767px) 112px, (max-width: 1023px) 45vw, 360px");
  return <Image className={className} src={src} unoptimized={Boolean(activity.coverImageUrl)} width={840} height={344} sizes={responsiveSizes} priority={priority} alt={`Ảnh minh họa hoạt động ${activity.title}`} />;
}
export function DateMeta({ activity, detailed = false }: { activity: Activity; detailed?: boolean }) {
  return <div className="meta-list">
    <span><CalendarDays size={17} aria-hidden="true" />{dateLabel(activity.startsAt)} · {timeLabel(activity.startsAt)}–{timeLabel(activity.endsAt)}</span>
    <span><MapPin size={17} aria-hidden="true" />{activity.location}</span>
    <span><Clock3 size={17} aria-hidden="true" />{detailed ? "Số giờ dự kiến: " : "Giờ đóng góp dự kiến: "}{activity.expectedHours} giờ</span>
  </div>;
}
export function Capacity({ activity }: { activity: Activity }) {
  return <div className="capacity"><span><UsersRound size={17} aria-hidden="true" />Đã duyệt: <strong>{activity.approvedCount} / {activity.capacity} sinh viên</strong></span><progress value={participationPercent(activity.approvedCount, activity.capacity)} max={100} aria-label={`Đã duyệt ${activity.approvedCount} trên ${activity.capacity} sinh viên`} /></div>;
}
export const pageIcons = { CalendarDays, Clock3, MapPin, UsersRound, Search, ArrowRight, Bell };
