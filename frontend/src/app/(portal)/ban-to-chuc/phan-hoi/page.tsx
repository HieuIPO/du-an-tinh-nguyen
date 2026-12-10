import Link from "next/link";
import { FeedbackList } from "@/components/feedback-list";
import { activityStatusLabel } from "@/lib/activity-status";
import {
  organizerFeedbackHref,
  parseActivitySearchParam,
  parsePageParam,
} from "@/lib/report-contract";
import { getOrganizerFeedbackView } from "@/lib/server/report-service";

export default async function OrganizerFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{
    activity?: string | string[];
    page?: string | string[];
    activityPage?: string | string[];
    activitySearch?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const selected =
    typeof params.activity === "string" && params.activity.trim()
      ? params.activity.trim()
      : undefined;
  const page = parsePageParam(params.page);
  const activityPage = parsePageParam(params.activityPage);
  const activitySearch = parseActivitySearchParam(params.activitySearch);

  const view = await getOrganizerFeedbackView({
    selectedActivityId: selected,
    page,
    activityPage,
    activitySearch,
  });

  const completedActivities = view.activities.items.filter(
    (a) => a.status === "completed",
  );
  const totalActivityPages = Math.max(
    1,
    Math.ceil(view.activities.totalCount / Math.max(1, view.activities.pageSize)),
  );
  const orgHasZeroActivities =
    view.activities.totalCount === 0 &&
    !activitySearch &&
    activityPage === 1 &&
    !view.selectedActivity &&
    !view.error;

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">BAN TỔ CHỨC</p>
        <h1>Phản hồi sinh viên</h1>
        <p>Đọc đánh giá và góp ý của sinh viên đã tham gia hoạt động thuộc đơn vị bạn.</p>
      </div>

      <section className="panel">
        {orgHasZeroActivities ? (
          <div className="empty-state">
            <span className="empty-symbol" aria-hidden="true">
              ✎
            </span>
            <h3>Đơn vị chưa có hoạt động nào</h3>
            <p>Tạo hoạt động và hoàn tất chốt giờ để nhận phản hồi từ sinh viên tham gia.</p>
            <Link className="button button-secondary" href="/ban-to-chuc/hoat-dong">
              Đến Quản lý hoạt động
            </Link>
          </div>
        ) : (
          <>
            <form
              method="get"
              action="/ban-to-chuc/phan-hoi"
              className="filter-bar"
              style={{ marginBottom: "16px" }}
            >
              {selected && <input type="hidden" name="activity" value={selected} />}
              {selected && page > 1 && (
                <input type="hidden" name="page" value={String(page)} />
              )}
              <div className="search-field">
                <label htmlFor="activitySearch">Tìm hoạt động của đơn vị</label>
                <input
                  id="activitySearch"
                  name="activitySearch"
                  defaultValue={activitySearch}
                  maxLength={100}
                  placeholder="Nhập tên, mô tả hoặc địa điểm hoạt động…"
                />
              </div>
              <button className="button button-secondary">Tìm hoạt động</button>
              {activitySearch && (
                <Link
                  className="button button-text"
                  href={organizerFeedbackHref({ activity: selected, page })}
                >
                  Xóa lọc
                </Link>
              )}
            </form>

            <form method="get" action="/ban-to-chuc/phan-hoi" className="filter-bar">
              {activitySearch && (
                <input type="hidden" name="activitySearch" value={activitySearch} />
              )}
              {activityPage > 1 && (
                <input type="hidden" name="activityPage" value={String(activityPage)} />
              )}
              <div className="search-field">
                <label htmlFor="activity">
                  Chọn hoạt động ({view.activities.totalCount} kết quả · trang{" "}
                  {activityPage}/{totalActivityPages})
                </label>
                <select
                  id="activity"
                  name="activity"
                  defaultValue={view.selectedActivity?.id ?? ""}
                  required
                >
                  <option value="">Chọn hoạt động của đơn vị</option>
                  {view.selectorOptions.map((activity) => {
                    const outsideNote =
                      view.selectedOutsidePage &&
                      view.selectedActivity?.id === activity.id
                        ? " — Ngoài trang hiện tại"
                        : "";
                    return (
                      <option key={activity.id} value={activity.id}>
                        {activity.title} ({activityStatusLabel(activity.status)}
                        {outsideNote})
                      </option>
                    );
                  })}
                </select>
              </div>
              <button className="button button-primary">Xem phản hồi</button>
            </form>

            {!view.isDemo &&
              (view.activities.totalCount > view.activities.pageSize ||
                activityPage > 1) && (
                <nav
                  aria-label="Phân trang danh sách hoạt động"
                  className="pagination"
                  style={{ marginTop: "-12px", marginBottom: "20px" }}
                >
                  {activityPage > 1 && (
                    <Link
                      className="button button-secondary"
                      href={organizerFeedbackHref({
                        activity: selected,
                        page,
                        activityPage: activityPage - 1,
                        activitySearch,
                      })}
                    >
                      Danh sách trước
                    </Link>
                  )}
                  {activityPage * view.activities.pageSize < view.activities.totalCount && (
                    <Link
                      className="button button-secondary"
                      href={organizerFeedbackHref({
                        activity: selected,
                        page,
                        activityPage: activityPage + 1,
                        activitySearch,
                      })}
                    >
                      Danh sách sau
                    </Link>
                  )}
                </nav>
              )}

            {view.activities.items.length === 0 && (
              <p className="form-note" style={{ marginTop: 0 }}>
                Không tìm thấy hoạt động phù hợp với bộ lọc hiện tại.
              </p>
            )}

            {view.error && (
              <p role="alert" className="notice">
                {view.error}
              </p>
            )}

            {!selected && !view.error && (
              <div>
                <p className="form-note" style={{ marginTop: 0 }}>
                  Chọn một hoạt động để xem góp ý của sinh viên đã được xác nhận có mặt và chốt
                  giờ.
                </p>
                {completedActivities.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "12px" }}>
                    {completedActivities.map((activity) => (
                      <Link
                        key={activity.id}
                        className="button button-secondary"
                        href={organizerFeedbackHref({
                          activity: activity.id,
                          activityPage,
                          activitySearch,
                        })}
                      >
                        {activity.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}

            {selected && !view.error && view.feedbacks && (
              <>
                <FeedbackList
                  activityTitle={
                    view.selectedActivity?.title ??
                    view.feedbacks.items[0]?.activityTitle ??
                    "Hoạt động đã chọn"
                  }
                  items={view.feedbacks.items}
                  totalCount={view.feedbacks.totalCount}
                  isDemo={view.isDemo}
                  isCompleted={
                    view.selectedActivity
                      ? view.selectedActivity.status === "completed"
                      : undefined
                  }
                />

                {!view.isDemo &&
                  (view.feedbacks.totalCount > view.feedbacks.pageSize ||
                    view.feedbacks.page > 1) && (
                    <nav aria-label="Phân trang phản hồi" className="pagination">
                      {view.feedbacks.page > 1 && (
                        <Link
                          className="button button-secondary"
                          href={organizerFeedbackHref({
                            activity: selected,
                            page: view.feedbacks.page - 1,
                            activityPage,
                            activitySearch,
                          })}
                        >
                          Trang trước
                        </Link>
                      )}
                      {view.feedbacks.page * view.feedbacks.pageSize <
                        view.feedbacks.totalCount && (
                        <Link
                          className="button button-secondary"
                          href={organizerFeedbackHref({
                            activity: selected,
                            page: view.feedbacks.page + 1,
                            activityPage,
                            activitySearch,
                          })}
                        >
                          Trang sau
                        </Link>
                      )}
                    </nav>
                  )}
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}
