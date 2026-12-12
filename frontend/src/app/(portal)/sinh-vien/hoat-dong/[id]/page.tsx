import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3, MapPin, UsersRound, CheckSquare, Info, Gift, ClipboardList } from "lucide-react";
import { activities } from "@/data/mock";
import { ActivityImage, Category, Capacity } from "@/components/ui";
import { dateLabel, timeLabel } from "@/lib/ui-format";

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = activities.find(activity => activity.id === id);
  if (!a) notFound();
  return <div className="detail-page"><Link className="back-link" href="/sinh-vien/hoat-dong"><ArrowLeft size={17} />Quay lại danh sách hoạt động</Link>
    <div className="detail-grid"><article className="detail-primary"><div className="detail-title"><Category name={a.category} /><h1>{a.title}</h1><p><UsersRound size={18} />{a.organizationName}</p></div>
      <ActivityImage activity={a} className="detail-cover" priority />
      <section className="detail-section"><h2><ClipboardList size={22} />Giới thiệu</h2><p>{a.description}</p></section>
      <section className="detail-section"><h2><CheckSquare size={22} />Nội dung công việc</h2><ul><li>Tham gia các công việc theo hướng dẫn của Ban tổ chức.</li><li>Hỗ trợ chuẩn bị và giữ gìn khu vực diễn ra hoạt động.</li><li>Phối hợp cùng các tình nguyện viên khác trong quá trình tham gia.</li></ul></section>
      <section className="detail-section"><h2><Gift size={22} />Quyền lợi khi tham gia</h2><ul><li>Được ghi nhận số giờ tình nguyện sau khi Ban tổ chức xác nhận.</li><li>Góp phần tạo nên những thay đổi tích cực cho cộng đồng.</li></ul></section>
      <section className="detail-note"><h2><Info size={22} />Lưu ý</h2><ul><li>Chuẩn bị trang phục phù hợp và mang theo bình nước cá nhân.</li><li>Đến đúng giờ, theo dõi thông tin từ Ban tổ chức trước khi tham gia.</li></ul></section>
    </article><aside className="detail-aside"><div className="detail-aside-heading"><CalendarDays size={23} /><h2>Đăng ký tham gia</h2></div><dl className="detail-facts"><div><dt><CalendarDays size={20} />Thời gian bắt đầu</dt><dd>{dateLabel(a.startsAt)} · {timeLabel(a.startsAt)}</dd></div><div><dt><CalendarDays size={20} />Thời gian kết thúc</dt><dd>{dateLabel(a.endsAt)} · {timeLabel(a.endsAt)}</dd></div><div><dt><MapPin size={20} />Địa điểm</dt><dd>{a.location}</dd></div><div><dt><CalendarDays size={20} />Hạn đăng ký</dt><dd>{dateLabel(a.registrationDeadline)} · {timeLabel(a.registrationDeadline)}</dd></div><div><dt><Clock3 size={20} />Số giờ dự kiến</dt><dd>{a.expectedHours} giờ</dd></div><div><dt><UsersRound size={20} />Sinh viên đã duyệt</dt><dd>{a.approvedCount} / {a.capacity} sinh viên</dd></div></dl><Capacity activity={a} /><button className="button button-primary full-width" disabled>Đăng ký tham gia</button><p className="demo-note"><Info size={17} />Bản xem giao diện: đăng ký đang tắt, chưa có dữ liệu được gửi đi.</p></aside></div>
  </div>;
}
