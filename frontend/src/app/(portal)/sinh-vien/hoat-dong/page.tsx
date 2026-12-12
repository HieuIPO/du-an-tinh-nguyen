import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ListFilter, Search, SlidersHorizontal } from "lucide-react";
import { filterAndSortActivities } from "@/lib/ui-format";
import { listActivities } from "@/lib/server/activities";
import { getSession, isDemoMode } from "@/lib/server/session";
import { ActivityCard } from "@/components/activity";
import { categoryIcons } from "@/components/ui";

type Query = Record<string, string | string[] | undefined>;
const BASE_CATEGORIES = ["Môi trường", "Sức khỏe", "Giáo dục", "Cộng đồng"];

export default async function Activities({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const q = (typeof params.q === "string" ? params.q : "").trim().slice(0, 100);
  const category = (typeof params.category === "string" ? params.category : "").trim().slice(0, 100);
  const sort = typeof params.sort === "string" && params.sort === "soonest" ? "soonest" : "newest";
  const page = typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;

  const [user, result] = await Promise.all([
    getSession(),
    listActivities("student", { search: q, category, page }),
  ]);
  const demo = isDemoMode();
  const displayName = user?.fullName.trim().split(/\s+/).pop() ?? "bạn";
  const categories = [...new Set([...BASE_CATEGORIES, ...result.items.map(a => a.category)])];
  const items = demo
    ? filterAndSortActivities(result.items.filter(a => a.status === "open"), q, category, sort)
    : filterAndSortActivities(result.items, "", "", sort);
  const href = (target: number) => `/sinh-vien/hoat-dong?${new URLSearchParams({ q, category, page: String(target) })}`;

  return <div className="discover-page">
    <section className="discover-hero" aria-label="Chào mừng">
      <div className="hero-copy">
        <h1>
          Chào {displayName}!{" "}
          <span className="hero-wave-wrap" aria-hidden="true">
            👋
            <svg className="hero-spark" width="22" height="22" viewBox="0 0 22 22" fill="none">
              <path d="M5 13L10 4M9 16L18 9M12 20L20 17" stroke="#278534" strokeWidth="2.3" strokeLinecap="round" />
            </svg>
          </span>
        </h1>
        <p>Cùng tham gia các hoạt động tình nguyện,<br />lan tỏa giá trị tốt đẹp trong cộng đồng sinh viên!</p>
        <svg className="hero-underline-svg" width="136" height="18" viewBox="0 0 136 18" fill="none" aria-hidden="true">
          <path d="M3 12C42 4 92 2 133 6" stroke="#368d43" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 16C58 11 94 10 120 13" stroke="#78c480" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      <div className="hero-banner-card">
        <Image src="/volunteer/banner.jpg" width={673} height={280} alt="Sinh viên tham gia hoạt động cộng đồng" priority />
        <div className="hero-banner-overlay" aria-hidden="true">
          <div className="hero-brush-wrap">
            <svg className="hero-brush-svg" viewBox="0 0 248 56" fill="none">
              <path
                d="M14 14C62 6 178 4 234 9C244 10 247 22 242 34C237 45 224 49 208 50C146 53 56 52 16 46C4 44 1 32 5 22C8 16 11 15 14 14Z"
                fill="#2f833b"
              />
            </svg>
            <span className="hero-brush-text">Sinh viên tình nguyện</span>
          </div>
          <p className="hero-banner-slogan">
            Vì cộng đồng
            <br />
            xanh – nhân ái – sẻ chia{" "}
            <svg className="hero-banner-leaf-svg" width="24" height="22" viewBox="0 0 24 22" fill="none">
              <path d="M4 17C5 9 12 4 21 4C20 13 13 18 4 17Z" fill="#59a85d" />
              <path d="M3 19C8 14 13 10 19 6" stroke="#1e6128" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M8 7C6 4 3 3 1 4C2 7 5 9 8 7Z" fill="#7dc67f" />
            </svg>
          </p>
        </div>
      </div>
    </section>

    <form key={`${q}-${category}`} className="discover-filters" method="get" action="/sinh-vien/hoat-dong">
      <div className="search-input">
        <Search size={18} aria-hidden="true" />
        <label className="sr-only" htmlFor="activity-search">Tìm hoạt động</label>
        <input id="activity-search" type="search" name="q" maxLength={100} defaultValue={q} placeholder="Tìm hoạt động theo tên hoặc địa điểm..." />
      </div>

      <span className="filter-divider" aria-hidden="true" />

      <div className="category-chips">
        <span className="chip-heading"><ListFilter size={15} aria-hidden="true" />Danh mục:</span>
        <Link className={`chip${!category ? " selected" : ""}`} href="/sinh-vien/hoat-dong">Tất cả</Link>
        {categories.map(c => {
          const Icon = categoryIcons[c];
          const isHealth = c === "Sức khỏe";
          return (
            <Link
              className={`chip${category === c ? " selected" : ""}${isHealth ? " chip-health" : ""}`}
              href={{ pathname: "/sinh-vien/hoat-dong", query: { ...(q && { q }), category: c, ...(sort !== "newest" && { sort }) } }}
              key={c}
            >
              {Icon && <Icon size={15} aria-hidden="true" />}{c}
            </Link>
          );
        })}
      </div>

      <label className="filter-mobile-label" htmlFor="category-select">Lĩnh vực</label>
      <div className="category-select-wrap">
        <select id="category-select" className="category-select" name="category" defaultValue={category}>
          <option value="">Tất cả lĩnh vực</option>
          {categories.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      <button className="button button-primary filter-submit" type="submit"><SlidersHorizontal size={18} />Lọc</button>
    </form>

    <div className="list-heading">
      <h2><span className="heading-bar" aria-hidden="true" />Các hoạt động đang mở đăng ký</h2>
      <div className="list-tools">
        <form key={sort} method="get">
          <input type="hidden" name="q" value={q} />
          <input type="hidden" name="category" value={category} />
          <label htmlFor="sort-activities">Sắp xếp:</label>
          <select id="sort-activities" name="sort" defaultValue={sort}>
            <option value="newest">Mới nhất</option>
            <option value="soonest">Sắp diễn ra</option>
          </select>
          <button type="submit" className="sort-apply" aria-label="Áp dụng sắp xếp"><ArrowRight size={16} /></button>
        </form>
      </div>
    </div>

    {items.length ? (
      <div className="activity-grid">{items.map(a => <ActivityCard key={a.id} activity={a} />)}</div>
    ) : (
      <section className="panel empty-state"><h2>Không tìm thấy hoạt động phù hợp</h2><p>Thử đổi từ khóa hoặc chọn lại danh mục.</p><Link className="button button-secondary" href="/sinh-vien/hoat-dong">Xem tất cả</Link></section>
    )}

    {!demo && result.totalCount > result.pageSize && (
      <nav aria-label="Phân trang hoạt động" className="pagination">
        {result.page > 1 && <Link className="button button-secondary" href={href(result.page - 1)}>Trang trước</Link>}
        {result.page * result.pageSize < result.totalCount && <Link className="button button-secondary" href={href(result.page + 1)}>Trang sau</Link>}
      </nav>
    )}
  </div>;
}
