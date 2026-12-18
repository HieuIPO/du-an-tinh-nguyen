import Link from "next/link";
import { Plus } from "lucide-react";
import { listActivities } from "@/lib/server/activities";
import { isApiMode, requireRole } from "@/lib/server/session";
import { AdminDataUnavailable } from "@/components/admin-data-unavailable";
import { ActivityTable } from "@/components/activity";
import type { ActivityStatus } from "@/types/domain";

const STATUS_TABS: ReadonlyArray<{ key: "all" | ActivityStatus; label: string }> = [
  { key: "all", label: "Tất cả" },
  { key: "open", label: "Đang mở đăng ký" },
  { key: "closed", label: "Đã đóng đăng ký" },
  { key: "draft", label: "Bản nháp" },
  { key: "completed", label: "Đã kết thúc" },
  { key: "cancelled", label: "Đã hủy" },
];

export default async function Management({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>;
}) {
  await requireRole("organizer");
  if (!isApiMode()) return <AdminDataUnavailable title="Quản lý hoạt động" />;
  const params = await searchParams;
  const page = typeof params.page === "string" && /^[1-9]\d{0,4}$/.test(params.page) ? Number(params.page) : 1;
  const activeStatus =
    typeof params.status === "string" && STATUS_TABS.some((t) => t.key === params.status)
      ? (params.status as "all" | ActivityStatus)
      : "all";
  const result = await listActivities("organizer", { page, pageSize: 50 });

  const filteredItems =
    activeStatus === "all"
      ? result.items
      : result.items.filter((item) => item.status === activeStatus);

  const countFor = (key: "all" | ActivityStatus) =>
    key === "all"
      ? result.items.length
      : result.items.filter((item) => item.status === key).length;

  return (
    <div className="management-page">
      <div className="page-heading heading-action">
        <div>
          <p className="eyebrow">TỔ CHỨC VÀ ĐIỀU PHỐI</p>
          <h1>Quản lý hoạt động</h1>
          <p>Danh sách hoạt động của đơn vị để quản lý trạng thái, rà soát lịch trình và chỉnh sửa thông tin.</p>
        </div>
        <Link className="button button-primary" href="/ban-to-chuc/hoat-dong/tao-moi">
          <Plus size={18} />
          Tạo hoạt động
        </Link>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>Danh sách hoạt động ({filteredItems.length})</h2>
        </div>

        <nav className="mgmt-status-tabs" aria-label="Lọc theo trạng thái hoạt động">
          {STATUS_TABS.map((tab) => {
            const href = tab.key === "all" ? "/ban-to-chuc/hoat-dong" : `/ban-to-chuc/hoat-dong?status=${tab.key}`;
            const active = activeStatus === tab.key;
            return (
              <Link
                key={tab.key}
                href={href}
                className={`mgmt-status-tab${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {tab.label} ({countFor(tab.key)})
              </Link>
            );
          })}
        </nav>

        <ActivityTable items={filteredItems} management apiMode />
        {result.totalCount > result.pageSize && (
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
