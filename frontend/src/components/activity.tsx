import Link from "next/link";
import { CalendarDays, ChevronRight, Landmark, UsersRound } from "lucide-react";
import type { Activity } from "@/types/domain";
import { ActivityImage, Category, DateMeta, Status } from "./ui";
import { ActivityRowActions } from "./activity-row-actions";
import { activitySummary } from "@/lib/activity-description";
import { dateLabel, participationPercent, timeLabel } from "@/lib/ui-format";

export const formatDate = dateLabel;
export function StatusBadge({ status }: { status: Activity["status"] }) {
  switch (status) {
    case "open":
      return <Status kind="success">Đang mở đăng ký</Status>;
    case "closed":
      return <Status kind="warning">Đã đóng đăng ký</Status>;
    case "draft":
      return <Status kind="muted">Bản nháp</Status>;
    case "cancelled":
      return <Status kind="danger">Đã hủy</Status>;
    default:
      return <Status kind="muted">Đã kết thúc</Status>;
  }
}
export function ActivityCard({ activity }: { activity: Activity }) {
  const statusText =
    activity.status === "open"
      ? "Đang mở đăng ký"
      : activity.status === "closed"
        ? "Đã đóng đăng ký"
        : activity.status === "draft"
          ? "Bản nháp"
          : activity.status === "cancelled"
            ? "Đã hủy"
            : "Đã kết thúc";
  const statusKind = activity.status === "open" ? "open" : activity.status === "closed" ? "closed" : "ended";
  return <article className="activity-card">
    <div className="activity-photo-frame">
      <div className="activity-photo">
        <ActivityImage activity={activity} />
        <div className="photo-labels">
          <Category name={activity.category} />
          <span className={`photo-status is-${statusKind}`}>{statusText}</span>
        </div>
      </div>
    </div>
    <div className="activity-body">
      <h3><Link href={`/sinh-vien/hoat-dong/${activity.id}`}>{activity.title}</Link></h3>
      <p className="activity-organization"><Landmark size={15} aria-hidden="true" /><span>{activity.organizationName}</span></p>
      <p className="activity-description">{activitySummary(activity.description)}</p>
      <DateMeta activity={activity} />
      <div className="activity-approved"><UsersRound size={17} aria-hidden="true" /><span>Đã duyệt: <strong>{activity.approvedCount} / {activity.capacity} sinh viên</strong></span></div>
      <Link className="button activity-cta" href={`/sinh-vien/hoat-dong/${activity.id}`}>Xem chi tiết <ChevronRight size={17} aria-hidden="true" /></Link>
    </div>
  </article>;
}
export function ActivityTable({
  items,
  management = false,
  apiMode = false,
}: {
  items: Activity[];
  management?: boolean;
  apiMode?: boolean;
}) {
  return <div className="table-scroll"><table className="activity-table"><caption className="sr-only">Danh sách hoạt động của đơn vị</caption><thead><tr><th>Hoạt động</th><th>Ngày tổ chức</th><th>Đã duyệt / Sức chứa</th><th>Trạng thái</th>{management && <th>Thao tác</th>}</tr></thead><tbody>{items.map(a => <tr key={a.id}>
    <td><span className="table-activity"><ActivityImage activity={a} sizes="60px" /><span><strong>{a.title}</strong><small>{a.location}</small></span></span></td>
    <td><span className="table-date"><CalendarDays size={16} />{dateLabel(a.startsAt)}<small>{timeLabel(a.startsAt)}–{timeLabel(a.endsAt)}</small></span></td>
    <td><span className="table-capacity"><strong>{a.approvedCount} / {a.capacity}</strong><progress value={participationPercent(a.approvedCount, a.capacity)} max={100} aria-label={`Đã duyệt ${a.approvedCount} trên ${a.capacity}`} /></span></td><td><div className="table-status-cell"><StatusBadge status={a.status} />{a.status === "cancelled" && a.cancelReason && <small className="table-cancel-reason">Lý do: {a.cancelReason}</small>}</div></td>
    {management && <td><ActivityRowActions activityId={a.id} status={a.status} apiMode={apiMode} /></td>}
  </tr>)}</tbody></table>{items.length === 0 && <div className="empty-state"><h2>Chưa có hoạt động</h2><p>Danh sách của đơn vị hiện đang trống.</p></div>}</div>;
}
