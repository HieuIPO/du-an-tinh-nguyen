import Link from "next/link";
import { Plus } from "lucide-react";
import { listActivities } from "@/lib/server/activities";
import { isDemoMode, requireRole } from "@/lib/server/session";
import { ActivityTable } from "@/components/activity";

export default async function Management({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireRole("organizer");
  const params = await searchParams;
  const page = typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;
  const demo = isDemoMode();
  const result = await listActivities("organizer", { page });

  return (
    <div className="management-page">
      <div className="page-heading heading-action">
        <div>
          <p className="eyebrow">TỔ CHỨC VÀ ĐIỀU PHỐI</p>
          <h1>Quản lý hoạt động</h1>
          <p>Danh sách hoạt động của đơn vị để rà soát lịch trình và chỉnh sửa thông tin.</p>
        </div>
        <Link className="button button-primary" href="/ban-to-chuc/hoat-dong/tao-moi">
          <Plus size={18} />
          Tạo hoạt động
        </Link>
      </div>
      <section className="panel">
        <div className="section-heading">
          <h2>Danh sách hoạt động ({result.totalCount})</h2>
          {demo && <span className="pill">Dữ liệu mẫu</span>}
        </div>
        <ActivityTable items={result.items} management apiMode={!demo} />
        {!demo && result.totalCount > result.pageSize && (
          <nav aria-label="Phân trang hoạt động" className="pagination">
            {page > 1 && <Link href={`/ban-to-chuc/hoat-dong?page=${page - 1}`}>Trang trước</Link>}
            {page * result.pageSize < result.totalCount && (
              <Link href={`/ban-to-chuc/hoat-dong?page=${page + 1}`}>Trang sau</Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
