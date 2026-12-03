import Link from "next/link";
import { activities } from "@/data/mock";
import { matchesText } from "@/lib/foundation";
import { ActivityCard } from "@/components/activity";

type Query = Record<string, string | string[] | undefined>;
export default async function Activities({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 100);
  const category = typeof params.category === "string" ? params.category : "";
  const items = activities.filter(a => matchesText(`${a.title} ${a.description} ${a.location}`, q) && (!category || a.category === category));
  return <><div className="page-heading"><p className="eyebrow">THAM GIA VÀ ĐÓNG GÓP</p><h1>Tìm hoạt động phù hợp với bạn</h1><p>Khám phá những cơ hội để kết nối với cộng đồng sinh viên.</p></div>
    <form className="filter-bar" action="/sinh-vien/hoat-dong" method="get"><div className="search-field"><label htmlFor="search">Tìm hoạt động</label><input id="search" name="q" defaultValue={q} maxLength={100} placeholder="Tên hoạt động, nội dung hoặc địa điểm…" /></div><div><label htmlFor="category">Danh mục</label><select id="category" name="category" defaultValue={category}><option value="">Tất cả danh mục</option>{[...new Set(activities.map(a => a.category))].map(c => <option key={c}>{c}</option>)}</select></div><button className="button button-primary">Tìm kiếm</button></form>
    <div className="list-heading"><h2>Hoạt động dành cho bạn</h2><span>{items.length} hoạt động mẫu</span></div>
    {items.length ? <div className="activity-grid">{items.map(a => <ActivityCard key={a.id} activity={a} />)}</div> : <section className="panel empty-state"><h2>Không tìm thấy hoạt động</h2><p>Thử từ khóa khác hoặc chọn lại danh mục.</p><Link className="button button-secondary" href="/sinh-vien/hoat-dong">Xóa bộ lọc</Link></section>}
  </>;
}
