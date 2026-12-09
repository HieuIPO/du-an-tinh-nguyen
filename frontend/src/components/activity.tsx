import Link from "next/link";
import type { Activity } from "@/types/domain";
import { activityStatusLabel } from "@/lib/activity-status";

export const formatDate = (value: string) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Bangkok" }).format(new Date(value));
export function StatusBadge({ status }: { status: Activity["status"] }) {
  return <span className={`status status-${status}`}>{activityStatusLabel(status)}</span>;
}
export function ActivityCard({ activity }: { activity: Activity }) {
  return <article className="activity-card"><div className="card-tags"><span className="eyebrow">{activity.category}</span><StatusBadge status={activity.status} /></div>
    <h2><Link href={`/sinh-vien/hoat-dong/${activity.id}`}>{activity.title}</Link></h2>
    <p className="activity-description">{activity.description}</p>
    <dl className="activity-meta"><div><dt>Thời gian</dt><dd>{formatDate(activity.startsAt)}</dd></div><div><dt>Địa điểm</dt><dd>{activity.location}</dd></div></dl>
    <div className="card-bottom"><span>{activity.approvedCount}/{activity.capacity} suất đã duyệt</span><Link className="text-link" href={`/sinh-vien/hoat-dong/${activity.id}`}>Xem chi tiết <span aria-hidden="true">→</span></Link></div>
  </article>;
}
export function ActivityTable({ items }: { items: Activity[] }) {
  return <div className="table-scroll"><table><caption className="sr-only">Hoạt động của đơn vị</caption><thead><tr><th>Hoạt động</th><th>Ngày tổ chức</th><th>Đã duyệt</th><th>Trạng thái</th></tr></thead><tbody>{items.map(a => <tr key={a.id}><td><strong>{a.title}</strong><small>{a.location}</small>{/^[0-9a-f-]{36}$/i.test(a.id) && <Link href={`/ban-to-chuc/hoat-dong/${a.id}/chinh-sua`}>Chỉnh sửa</Link>}</td><td>{formatDate(a.startsAt)}</td><td>{a.approvedCount}/{a.capacity}</td><td><StatusBadge status={a.status} /></td></tr>)}</tbody></table></div>;
}
