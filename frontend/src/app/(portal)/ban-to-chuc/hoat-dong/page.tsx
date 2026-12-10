import { ActivityTable } from "@/components/activity";
import { listActivities } from "@/lib/server/activities";
import { isDemoMode } from "@/lib/server/session";
import Link from "next/link";

export default async function Management({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const params = await searchParams;
  const page = typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;
  const result = await listActivities("organizer", { page });
  return <><div className="page-heading"><p className="eyebrow">TỔ CHỨC VÀ ĐIỀU PHỐI</p><h1>Quản lý hoạt động</h1><p>Hoạt động thuộc đơn vị của bạn.</p></div><section className="panel"><div className="section-heading"><h2>Danh sách hoạt động ({result.totalCount})</h2>{!isDemoMode() && <Link className="button button-primary" href="/ban-to-chuc/hoat-dong/tao">Tạo hoạt động</Link>}</div>{result.items.length ? <ActivityTable items={result.items} /> : <p className="empty-state">Chưa có hoạt động nào.</p>}{!isDemoMode() && result.totalCount > result.pageSize && <nav aria-label="Phân trang hoạt động" className="pagination">{page > 1 && <Link href={`/ban-to-chuc/hoat-dong?page=${page - 1}`}>Trang trước</Link>}{page * result.pageSize < result.totalCount && <Link href={`/ban-to-chuc/hoat-dong?page=${page + 1}`}>Trang sau</Link>}</nav>}<p className="form-note panel-note">{isDemoMode() ? "Dữ liệu mẫu; các thao tác ghi đang tắt." : "Chỉnh sửa và cập nhật trạng thái trong trang của từng hoạt động."}</p></section></>;
}
