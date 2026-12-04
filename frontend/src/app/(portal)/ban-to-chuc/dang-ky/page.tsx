import Link from "next/link";
import { listActivities } from "@/lib/server/activities";
import { fetchBackendJson, BackendError } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { activityDetailPath } from "@/lib/activity-query";
import { registrationListPath, registrationStatusLabel } from "@/lib/workflow-path";
import { RegistrationDecision } from "@/components/registration-controls";
import type { Activity, Registration } from "@/types/domain";

export default async function ReviewRegistrations({ searchParams }: { searchParams: Promise<{ activity?: string; activityPage?: string; activitySearch?: string }> }) {
  await requireRole("organizer");
  const params = await searchParams;
  const selected = typeof params.activity === "string" ? params.activity : "";
  const page = typeof params.activityPage === "string" && /^[1-9]\d{0,4}$/.test(params.activityPage) ? Number(params.activityPage) : 1;
  const search = typeof params.activitySearch === "string" ? params.activitySearch.slice(0, 100).trim() : "";
  const activities = await listActivities("organizer", { page, pageSize: 12, search });
  let selectedActivity: (Activity & { isOwnerOrganization?: boolean }) | null = activities.items.find(item => item.id === selected) ?? null;
  let rows: Registration[] = [];
  let error = "";
  if (selected) {
    if (isDemoMode()) {
      if (!selectedActivity) error = "Không tìm thấy hoạt động mẫu.";
    } else {
      try {
        const token = (await getAccessToken()) ?? "";
        const detail = await fetchBackendJson<Activity & { isOwnerOrganization: boolean }>(activityDetailPath(selected), token);
        if (!detail.isOwnerOrganization) error = "Bạn không có quyền xem hoạt động này.";
        else { selectedActivity = detail; rows = await fetchBackendJson<Registration[]>(registrationListPath(selected), token); }
      } catch (cause) { error = cause instanceof BackendError && cause.status === 403 ? "Bạn không có quyền xem hoạt động này." : "Không thể tải danh sách đăng ký hoặc mã hoạt động không hợp lệ."; }
    }
  }
  const pageHref = (target: number) => `/ban-to-chuc/dang-ky?${new URLSearchParams({ activity: selected, activitySearch: search, activityPage: String(target) })}`;
  return <><div className="page-heading"><p className="eyebrow">BAN TỔ CHỨC</p><h1>Duyệt đăng ký</h1><p>Chỉ xem và duyệt đơn của hoạt động thuộc đơn vị bạn.</p></div>
    <section className="panel"><form method="get" action="/ban-to-chuc/dang-ky" className="filter-bar"><input type="hidden" name="activity" value={selected} /><label htmlFor="activitySearch">Tìm hoạt động</label><input id="activitySearch" name="activitySearch" defaultValue={search} maxLength={100} /><button className="button button-secondary">Tìm</button></form>
      <form method="get" action="/ban-to-chuc/dang-ky" className="filter-bar"><input type="hidden" name="activitySearch" value={search} /><label htmlFor="activity">Hoạt động</label><select id="activity" name="activity" defaultValue={selected} required><option value="">Chọn hoạt động</option>{selectedActivity && !activities.items.some(item => item.id === selectedActivity?.id) && <option value={selectedActivity.id}>{selectedActivity.title}</option>}{activities.items.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select><button className="button button-primary">Xem đơn</button></form>
      {activities.totalCount > activities.pageSize && <nav className="pagination" aria-label="Phân trang chọn hoạt động">{page > 1 && <Link href={pageHref(page - 1)}>Hoạt động trước</Link>}{page * activities.pageSize < activities.totalCount && <Link href={pageHref(page + 1)}>Hoạt động sau</Link>}</nav>}
      {error && <p role="alert" className="notice">{error}</p>}
      {selected && !error && (rows.length ? rows.map(row => <article className="registration-row" key={row.id}><h2>{row.studentName}</h2><p>Mã sinh viên: {row.studentCode ?? "Không có"} · Trạng thái: {registrationStatusLabel(row.status)}</p>{row.status === "pending" && !isDemoMode() && <div className="decision-actions"><RegistrationDecision registrationId={row.id} status="approved" label="Duyệt" /><RegistrationDecision registrationId={row.id} status="rejected" label="Từ chối" /></div>}</article>) : <p className="empty-state">Chưa có đơn đăng ký cho hoạt động này.</p>)}
      {!selected && <p className="form-note">Chọn hoạt động để xem đơn. Nếu hoạt động không hiển thị, <Link href="/ban-to-chuc/hoat-dong">xem danh sách quản lý</Link>.</p>}
    </section></>;
}
