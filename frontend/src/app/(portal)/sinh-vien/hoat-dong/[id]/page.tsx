import Link from "next/link";
import { notFound } from "next/navigation";
import { activityById } from "@/lib/server/activities";
import { BackendError } from "@/lib/server/api-client";
import { isDemoMode } from "@/lib/server/session";
import { StatusBadge, formatDate } from "@/components/activity";
import { ActivityRegisterButton } from "@/components/registration-controls";

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isDemoMode() && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  let a;
  try { a = await activityById(id); }
  catch (error) { if (error instanceof BackendError && error.status === 404) notFound(); throw error; }
  if (!a) notFound();
  return <><Link className="text-link" href="/sinh-vien/hoat-dong">← Tất cả hoạt động</Link><div className="page-heading"><p className="eyebrow">{a.category}</p><h1>{a.title}</h1><StatusBadge status={a.status} /></div><div className="detail-grid"><section className="panel"><h2>Về hoạt động</h2><p className="prose">{a.description}</p><h2>Đơn vị tổ chức</h2><p>{a.organizationName}</p>{isDemoMode() && <p className="form-note">Thông tin hoạt động trong bản này là dữ liệu minh họa.</p>}</section><aside className="panel"><h2>Thông tin tham gia</h2><dl className="detail-meta"><dt>Ngày tổ chức</dt><dd>{formatDate(a.startsAt)}</dd><dt>Địa điểm</dt><dd>{a.location}</dd><dt>Hạn đăng ký</dt><dd>{formatDate(a.registrationDeadline)}</dd><dt>Số giờ dự kiến</dt><dd>{a.expectedHours} giờ</dd><dt>Đã duyệt</dt><dd>{a.approvedCount}/{a.capacity} sinh viên</dd></dl>{!isDemoMode() && a.status === "open" ? <ActivityRegisterButton activityId={a.id} /> : <p className="form-note">{isDemoMode() ? "Đăng ký đang tắt trong bản xem trước; chưa có dữ liệu nào được gửi." : "Hoạt động hiện không nhận đăng ký."}</p>}</aside></div></>;
}
