import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronRight, Clock3, Eye, Flag, UsersRound } from "lucide-react";
import { summarizeOrganizerActivities } from "@/lib/organizer-real-data";
import { activityStatusLabel } from "@/lib/activity-status";
import { listActivities } from "@/lib/server/activities";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode, requireRole } from "@/lib/server/session";
import { dateLabel, timeLabel } from "@/lib/ui-format";
import { registrationListPath } from "@/lib/workflow-path";
import type { Activity, Registration } from "@/types/domain";

async function loadAllActivities(): Promise<Activity[]> {
  const first = await listActivities("organizer", { page: 1, pageSize: 50 });
  const items = [...first.items];
  for (let page = 2; items.length < first.totalCount; page++) {
    const next = await listActivities("organizer", { page, pageSize: 50 });
    if (!next.items.length || next.items.every((item) => items.some((seen) => seen.id === item.id))) {
      throw new Error("Không thể tải đủ hoạt động của đơn vị.");
    }
    items.push(...next.items.filter((item) => !items.some((seen) => seen.id === item.id)));
  }
  return items;
}

async function loadPendingCounts(activities: Activity[]): Promise<Record<string, number>> {
  const token = (await getAccessToken()) ?? "";
  const counts: Record<string, number> = {};
  for (let i = 0; i < activities.length; i += 4) {
    const batch = activities.slice(i, i + 4);
    const lists = await Promise.all(batch.map((activity) => fetchBackendJson<Registration[]>(registrationListPath(activity.id), token)));
    batch.forEach((activity, index) => {
      counts[activity.id] = lists[index].filter((r) => r.status === "pending").length;
    });
  }
  return counts;
}

async function loadOverviewData() {
  const activities = await loadAllActivities();
  const pendingCounts = await loadPendingCounts(activities.filter((a) => a.status === "open" || a.status === "closed"));
  return { activities, summary: summarizeOrganizerActivities(activities, pendingCounts, Date.now()) };
}

export default async function Overview() {
  await requireRole("organizer");
  if (!isApiMode()) {
    return <div className="overview-page"><h1>Tổng quan công việc</h1><p>Cần kết nối cơ sở dữ liệu để xem số liệu hoạt động.</p></div>;
  }

  const data = await loadOverviewData().catch(() => null);
  if (!data) {
    return <div className="overview-page"><h1>Tổng quan công việc</h1><p role="alert">Không thể tải dữ liệu hoạt động từ hệ thống lúc này. Vui lòng thử lại sau.</p></div>;
  }
  const { activities, summary } = data;
  const cards = [
    { value: summary.total, label: "Hoạt động", sub: "Thuộc đơn vị", Icon: CalendarDays },
    { value: summary.approved, label: "Sinh viên tham gia", sub: "Tổng số đã duyệt", Icon: UsersRound },
    { value: summary.expectedHours, label: "Giờ dự kiến", sub: "Tổng giờ hoạt động", Icon: Clock3 },
    { value: summary.open, label: "Đang mở đăng ký", sub: "Cần theo dõi", Icon: UsersRound },
    { value: summary.finalize.length, label: "Hoạt động cần chốt", sub: "Đã bắt đầu, chưa chốt", Icon: Flag },
  ];
  const table = activities.slice(0, 10);
  return <div className="overview-page">
    <div className="org-page-head"><div><h1>Tổng quan công việc</h1><p>Quản lý hoạt động tình nguyện và theo dõi các công việc chính của đơn vị.</p></div></div>
    <section className="org-kpi-grid" aria-label="Số liệu tổng quan">{cards.map(({ value, label, sub, Icon }) => <article key={label} className="org-kpi-card"><span className="org-kpi-icon" aria-hidden="true"><Icon size={22} /></span><div className="org-kpi-body"><strong>{value}</strong><span>{label}</span><small>{sub}</small></div></article>)}</section>
    <h2 className="org-section-title">Công việc ưu tiên</h2>
    <div className="org-priority-grid">
      <section className="org-priority-card"><div className="org-priority-head"><h3><CalendarDays size={18} aria-hidden="true" />Hoạt động sắp diễn ra <span>({summary.upcoming.length})</span></h3><Link href="/ban-to-chuc/hoat-dong" aria-label="Xem hoạt động sắp diễn ra"><ChevronRight size={17} aria-hidden="true" /></Link></div><div className="org-priority-list">{summary.upcoming.slice(0, 5).map((a) => <Link key={a.id} href={`/ban-to-chuc/hoat-dong/${a.id}/chinh-sua`} className="org-priority-row is-media"><Image src={a.coverImageUrl || "/volunteer/banner.jpg"} width={76} height={48} alt="" /><div><strong>{a.title}</strong><small><CalendarDays size={12} aria-hidden="true" />{dateLabel(a.startsAt)} · {timeLabel(a.startsAt)}</small></div></Link>)}{!summary.upcoming.length && <p>Chưa có hoạt động sắp diễn ra.</p>}</div></section>
      <section className="org-priority-card"><div className="org-priority-head is-amber"><h3><UsersRound size={18} aria-hidden="true" />Đăng ký đang chờ duyệt <span>({summary.pendingTotal})</span></h3><Link href="/ban-to-chuc/dang-ky" aria-label="Xem đăng ký chờ duyệt"><ChevronRight size={17} aria-hidden="true" /></Link></div><div className="org-priority-list">{summary.pending.slice(0, 5).map(({ activity, count }) => <Link key={activity.id} href={`/ban-to-chuc/dang-ky?activity=${activity.id}`} className="org-priority-row"><strong>{activity.title}</strong><span className="org-peach-pill">{count} chờ duyệt</span></Link>)}{!summary.pending.length && <p>Không có đăng ký đang chờ duyệt.</p>}</div></section>
      <section className="org-priority-card"><div className="org-priority-head"><h3><Flag size={18} aria-hidden="true" />Cần chốt kết quả <span>({summary.finalize.length})</span></h3><Link href="/ban-to-chuc/diem-danh" aria-label="Xem hoạt động cần chốt kết quả"><ChevronRight size={17} aria-hidden="true" /></Link></div><div className="org-priority-list">{summary.finalize.slice(0, 5).map((a) => <Link key={a.id} href={`/ban-to-chuc/diem-danh?activity=${a.id}`} className="org-priority-row"><div><strong>{a.title}</strong><small><CalendarDays size={12} aria-hidden="true" />{dateLabel(a.startsAt)}</small></div><span className="org-peach-pill">Chưa chốt</span></Link>)}{!summary.finalize.length && <p>Không có hoạt động cần chốt.</p>}</div></section>
    </div>
    <div className="org-table-head"><h2>Danh sách hoạt động của đơn vị ({summary.total})</h2><Link className="text-link" href="/ban-to-chuc/hoat-dong">Xem tất cả <ArrowRight size={15} aria-hidden="true" /></Link></div>
    <section className="org-table-card" aria-label="Danh sách hoạt động của đơn vị"><div className="org-table-scroll"><table className="org-table"><thead><tr><th>#</th><th>Tên hoạt động</th><th>Ngày tổ chức</th><th>Đã duyệt / Sức chứa</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{table.map((a, index) => <tr key={a.id}><td className="org-col-idx">{index + 1}</td><td><div className="org-activity-cell"><Image src={a.coverImageUrl || "/volunteer/banner.jpg"} width={64} height={42} alt="" /><strong>{a.title}</strong></div></td><td><div className="org-date-cell"><CalendarDays size={15} aria-hidden="true" /><div><span>{dateLabel(a.startsAt)}</span><small>{timeLabel(a.startsAt)} – {timeLabel(a.endsAt)}</small></div></div></td><td><span className="org-cap-cell"><UsersRound size={15} aria-hidden="true" /><strong>{a.approvedCount}</strong> / {a.capacity}</span></td><td><span className={`org-status-pill is-${a.status === "open" ? "recruiting" : a.status === "completed" ? "ended" : "pending"}`}>{activityStatusLabel(a.status)}</span></td><td><div className="org-action-cell"><Link href={`/ban-to-chuc/hoat-dong/${a.id}/chinh-sua`} className="org-view-link"><Eye size={15} aria-hidden="true" />Xem chi tiết</Link></div></td></tr>)}{!table.length && <tr><td colSpan={6}>Chưa có hoạt động nào của đơn vị.</td></tr>}</tbody></table></div>{activities.length > table.length && <p style={{ padding: "0 20px 16px" }}>Đang hiển thị {table.length} trong {summary.total} hoạt động. Chọn Xem tất cả để xem đầy đủ.</p>}</section>
  </div>;
}
