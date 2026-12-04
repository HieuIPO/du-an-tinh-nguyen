import Link from "next/link";
import { ActivityTable } from "@/components/activity";
import { listActivities } from "@/lib/server/activities";
import { isDemoMode, requireRole } from "@/lib/server/session";

export default async function Overview() {
  const user = await requireRole("organizer");
  const result = await listActivities("organizer", { page: 1, pageSize: 10 });
  return <><div className="page-heading"><p className="eyebrow">BAN TỔ CHỨC</p><h1>Cùng tổ chức những hoạt động ý nghĩa</h1><p>{user.organizationName ?? "Đơn vị của bạn"}</p></div><section className="welcome-panel"><div><h2>Một nơi để theo dõi trọn hành trình</h2><p>Từ mở đăng ký đến xác nhận tham gia, chốt giờ và nhận góp ý.</p></div><Link className="button button-primary" href="/ban-to-chuc/hoat-dong">Quản lý hoạt động</Link></section><section className="panel"><div className="section-heading"><h2>Hoạt động của đơn vị ({result.totalCount})</h2>{isDemoMode() && <span className="pill">Dữ liệu minh họa</span>}</div>{result.items.length ? <ActivityTable items={result.items} /> : <p className="empty-state">Chưa có hoạt động nào.</p>}{result.totalCount > result.items.length && <Link className="text-link" href="/ban-to-chuc/hoat-dong">Xem tất cả hoạt động →</Link>}</section></>;
}
