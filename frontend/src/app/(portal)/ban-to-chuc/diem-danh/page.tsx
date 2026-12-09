import Link from "next/link";
import { AttendanceOrganizerPanel } from "@/components/attendance-organizer-panel";
import styles from "@/components/attendance.module.css";
import { buildOrganizerAttendanceHref } from "@/lib/attendance-rules";
import { loadOrganizerAttendanceWorkspace } from "@/lib/server/attendance";

export default async function OrganizerAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string; activityPage?: string; activitySearch?: string }>;
}) {
  const params = await searchParams;
  const {
    demo,
    activities,
    activityOptions,
    selectedParam,
    activityPage,
    activitySearch,
    selectedOnCurrentPage,
    selectedActivity,
    registrations,
    sessions,
    loadError,
    serverNowMs,
  } = await loadOrganizerAttendanceWorkspace(params);

  const pageSize = Math.max(1, activities.pageSize || 20);
  const totalPages = Math.max(1, Math.ceil(activities.totalCount / pageSize));
  const hasPrev = !demo && activityPage > 1;
  const hasNext = !demo && activityPage * pageSize < activities.totalCount;

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">BAN TỔ CHỨC</p>
        <h1>Điểm danh &amp; chốt kết quả</h1>
        <p>
          Chọn hoạt động của đơn vị để mở/đóng phiên QR, điểm danh thủ công có lý do và chốt giờ tình nguyện.
        </p>
      </div>

      <section className="panel">
        <form method="get" action="/ban-to-chuc/diem-danh" className={styles.filterRow}>
          {selectedParam && <input type="hidden" name="activity" value={selectedParam} />}
          <div className={styles.filterField}>
            <label htmlFor="activity-search">Tìm hoạt động của đơn vị</label>
            <input
              key={activitySearch}
              id="activity-search"
              name="activitySearch"
              type="search"
              defaultValue={activitySearch}
              maxLength={100}
              placeholder="Tìm theo tên, địa điểm hoặc mô tả…"
            />
          </div>
          <div className={styles.buttonRow}>
            <button type="submit" className="button button-secondary">
              Tìm hoạt động
            </button>
            {activitySearch && (
              <Link
                href={buildOrganizerAttendanceHref({ activity: selectedParam })}
                className="button button-text"
              >
                Xóa tìm kiếm
              </Link>
            )}
          </div>
        </form>

        <form method="get" action="/ban-to-chuc/diem-danh" className="filter-bar">
          {activitySearch && <input type="hidden" name="activitySearch" value={activitySearch} />}
          {activityPage > 1 && <input type="hidden" name="activityPage" value={String(activityPage)} />}
          <div className="search-field">
            <label htmlFor="organizer-activity">
              Hoạt động của đơn vị ({activities.totalCount} hoạt động)
            </label>
            <select
              key={`${selectedParam}|${activityPage}|${activitySearch}`}
              id="organizer-activity"
              name="activity"
              defaultValue={selectedParam}
              required
            >
              <option value="">Chọn hoạt động…</option>
              {activityOptions.map((item) => {
                const offPageSelected =
                  selectedActivity?.id === item.id && !selectedOnCurrentPage;
                return (
                  <option key={item.id} value={item.id}>
                    {offPageSelected ? `${item.title} (đang chọn)` : item.title}
                  </option>
                );
              })}
            </select>
          </div>
          <button type="submit" className="button button-primary">
            Tải phiên điểm danh
          </button>
        </form>

        {!demo && (activities.totalCount > pageSize || activityPage > 1) && (
          <div className={styles.buttonRow} style={{ justifyContent: "space-between", marginBottom: 12 }}>
            <span className="muted">
              Trang {activityPage}/{totalPages} · Hiển thị {activities.items.length}/{activities.totalCount} hoạt động
            </span>
            <nav aria-label="Phân trang danh sách hoạt động" className={styles.buttonRow}>
              {hasPrev && (
                <Link
                  className="button button-secondary"
                  href={buildOrganizerAttendanceHref({
                    activity: selectedParam,
                    activityPage: activityPage - 1,
                    activitySearch,
                  })}
                >
                  Trang trước
                </Link>
              )}
              {hasNext && (
                <Link
                  className="button button-secondary"
                  href={buildOrganizerAttendanceHref({
                    activity: selectedParam,
                    activityPage: activityPage + 1,
                    activitySearch,
                  })}
                >
                  Trang sau
                </Link>
              )}
              {activityPage > 1 && activities.items.length === 0 && (
                <Link
                  className="button button-secondary"
                  href={buildOrganizerAttendanceHref({
                    activity: selectedParam,
                    activityPage: 1,
                    activitySearch,
                  })}
                >
                  Về trang 1
                </Link>
              )}
            </nav>
          </div>
        )}

        {activities.items.length === 0 && (
          <p className="form-note">
            {activitySearch
              ? "Không có hoạt động nào khớp từ khóa tìm kiếm trên trang này."
              : "Chưa có hoạt động nào ở trang này."}
          </p>
        )}

        {loadError && (
          <p className="notice" role="alert">
            {loadError}
          </p>
        )}

        {!selectedParam && (
          <p className="form-note">
            Chọn một hoạt động thuộc đơn vị bạn để quản lý điểm danh.{" "}
            <Link className="text-link" href="/ban-to-chuc/hoat-dong">
              Xem danh sách hoạt động →
            </Link>
          </p>
        )}
      </section>

      {selectedActivity && !loadError && (
        <AttendanceOrganizerPanel
          key={selectedActivity.id}
          activity={selectedActivity}
          registrations={registrations}
          sessions={sessions}
          serverNowMs={serverNowMs}
          isDemoMode={demo}
        />
      )}
    </>
  );
}
