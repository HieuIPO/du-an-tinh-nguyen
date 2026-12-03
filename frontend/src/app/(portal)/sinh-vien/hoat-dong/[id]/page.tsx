import Link from "next/link";
import { notFound } from "next/navigation";
import { activities } from "@/data/mock";
import { StatusBadge, formatDate } from "@/components/activity";

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = activities.find(activity => activity.id === id);
  if (!a) notFound();
  return <><Link className="text-link" href="/sinh-vien/hoat-dong">← Tất cả hoạt động</Link><div className="page-heading"><p className="eyebrow">{a.category}</p><h1>{a.title}</h1><StatusBadge status={a.status} /></div><div className="detail-grid"><section className="panel"><h2>Về hoạt động</h2><p className="prose">{a.description}</p><h2>Đơn vị tổ chức</h2><p>{a.organizationName}</p><p className="form-note">Thông tin hoạt động trong bản này là dữ liệu minh họa.</p></section><aside className="panel"><h2>Thông tin tham gia</h2><dl className="detail-meta"><dt>Ngày tổ chức</dt><dd>{formatDate(a.startsAt)}</dd><dt>Địa điểm</dt><dd>{a.location}</dd><dt>Hạn đăng ký</dt><dd>{formatDate(a.registrationDeadline)}</dd><dt>Số giờ dự kiến</dt><dd>{a.expectedHours} giờ</dd><dt>Đã duyệt</dt><dd>{a.approvedCount}/{a.capacity} sinh viên</dd></dl><button className="button button-primary full-width" disabled>Đăng ký tham gia</button><p className="form-note">Đăng ký đang tắt trong bản xem trước; chưa có dữ liệu nào được gửi.</p></aside></div></>;
}
