import Link from "next/link";
import { ActivityCard } from "@/components/activity";
import { listActivities } from "@/lib/server/activities";
import { isDemoMode } from "@/lib/server/session";

type Query = Record<string, string | string[] | undefined>;
export default async function Activities({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 100);
  const category = (typeof params.category === "string" ? params.category : "").trim().slice(0, 100);
  const page = typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;
  const result = await listActivities("student", { search: q, category, page });
  const href = (target: number) => `/sinh-vien/hoat-dong?${new URLSearchParams({ q, category, page: String(target) })}`;
  return <><div className="page-heading"><p className="eyebrow">THAM GIA VÀ ĐÓNG GÓP</p><h1>Tìm hoạt động phù hợp với bạn</h1><p>Khám phá những cơ hội để kết nối với cộng đồng sinh viên.</p></div>
    <form className="filter-bar" action="/sinh-vien/hoat-dong" method="get"><div className="search-field"><label htmlFor="search">Tìm hoạt động</label><input id="search" name="q" defaultValue={q} maxLength={100} placeholder="Tên hoạt động, nội dung hoặc địa điểm…" /></div><div><label htmlFor="category">Danh mục</label><input id="category" name="category" defaultValue={category} maxLength={100} placeholder="Tất cả danh mục" /></div><button className="button button-primary">Tìm kiếm</button></form>
    <div className="list-heading"><h2>Hoạt động dành cho bạn</h2><span>{result.totalCount} hoạt động{isDemoMode() ? " mẫu" : ""}</span></div>
    {result.items.length ? <div className="activity-grid">{result.items.map(a => <ActivityCard key={a.id} activity={a} />)}</div> : <section className="panel empty-state"><h2>Không tìm thấy hoạt động</h2><p>Thử từ khóa khác hoặc chọn lại danh mục.</p><Link className="button button-secondary" href="/sinh-vien/hoat-dong">Xóa bộ lọc</Link></section>}
    {!isDemoMode() && result.totalCount > result.pageSize && <nav aria-label="Phân trang hoạt động" className="pagination">{result.page > 1 && <Link className="button button-secondary" href={href(result.page - 1)}>Trang trước</Link>}{result.page * result.pageSize < result.totalCount && <Link className="button button-secondary" href={href(result.page + 1)}>Trang sau</Link>}</nav>}
  </>;
}
