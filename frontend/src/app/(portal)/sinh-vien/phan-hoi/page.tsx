import Link from "next/link";
import { formatDate } from "@/components/activity";
import { FeedbackForm } from "@/components/feedback-form";
import {
  formatDateTime,
  formatHours,
  parsePageParam,
  studentFeedbackHref,
} from "@/lib/report-contract";
import { getStudentFeedbackOverview } from "@/lib/server/report-service";

export default async function StudentFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string | string[]; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const selected =
    typeof params.activity === "string" && params.activity.trim()
      ? params.activity.trim()
      : undefined;
  const page = parsePageParam(params.page);

  const overview = await getStudentFeedbackOverview(selected, page);

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">SINH VIÊN</p>
        <h1>Phản hồi hoạt động</h1>
        <p>
          Gửi đánh giá sau khi bạn được duyệt, có mặt điểm danh và hoạt động đã được Ban tổ chức
          chốt giờ.
        </p>
      </div>

      {overview.isDemo ? (
        <section className="panel empty-state">
          <span className="pill" style={{ marginBottom: "14px" }}>
            Dữ liệu mẫu
          </span>
          <h2>Bản xem trước không lưu phản hồi</h2>
          <p>
            Chuyển sang DATA_MODE=api khi backend đã chạy để xem các hoạt động đủ điều kiện và gửi
            đánh giá thật.
          </p>
          <Link className="button button-secondary" href="/sinh-vien/hoat-dong">
            Khám phá hoạt động
          </Link>
        </section>
      ) : overview.error ? (
        <section className="panel">
          <p role="alert" className="notice" style={{ marginBottom: "16px" }}>
            {overview.error}
          </p>
          <Link className="button button-secondary" href="/sinh-vien/hoat-dong">
            Quay lại danh sách hoạt động
          </Link>
        </section>
      ) : (
        <>
          {overview.selectedCheck && (
            <section className="panel" aria-live="polite">
              <div className="section-heading">
                <h2>
                  {overview.selectedCheck.title || "Kiểm tra điều kiện gửi phản hồi"}
                </h2>
                <span className="pill">
                  {overview.selectedCheck.eligibility?.state === "lookup_error"
                    ? "Không thể kiểm tra"
                    : "Chưa đủ điều kiện"}
                </span>
              </div>
              {overview.selectedCheck.error ||
              overview.selectedCheck.eligibility?.state === "lookup_error" ? (
                <p role="alert" className="notice" style={{ marginBottom: "12px" }}>
                  {overview.selectedCheck.error || overview.selectedCheck.eligibility?.reason}
                </p>
              ) : (
                <p className="form-note" style={{ marginTop: 0 }}>
                  {overview.selectedCheck.eligibility?.reason}
                </p>
              )}
              <Link className="text-link" href="/sinh-vien/phan-hoi">
                Xem tất cả hoạt động đã hoàn thành
              </Link>
            </section>
          )}

          {overview.totalCount === 0 ? (
            <section className="panel empty-state">
              <span className="empty-symbol" aria-hidden="true">
                ★
              </span>
              <h2>Chưa có hoạt động đã hoàn thành</h2>
              <p>
                Sau khi tham gia hoạt động, được điểm danh có mặt và Ban tổ chức chốt giờ, biểu mẫu
                gửi phản hồi sẽ hiển thị tại đây.
              </p>
              <div className="decision-actions" style={{ justifyContent: "center" }}>
                <Link className="button button-primary" href="/sinh-vien/hoat-dong">
                  Khám phá hoạt động
                </Link>
                <Link className="button button-secondary" href="/sinh-vien/dang-ky">
                  Hoạt động của tôi
                </Link>
              </div>
            </section>
          ) : overview.entries.length === 0 ? (
            <section className="panel empty-state">
              <h2>Trang này chưa có dữ liệu</h2>
              <p>
                Bạn có {overview.totalCount} hoạt động đã hoàn thành trên {overview.totalPages}{" "}
                trang.
              </p>
              <Link
                className="button button-secondary"
                href={studentFeedbackHref({ activity: selected, page: 1 })}
              >
                Về trang đầu
              </Link>
            </section>
          ) : (
            <>
              <div className="list-heading">
                <h2>Hoạt động đã hoàn thành</h2>
                <span>
                  {overview.totalCount} hoạt động · Trang {overview.page}/{overview.totalPages}
                </span>
              </div>

              <div className="item-stack">
                {overview.entries.map(({ historyItem, eligibility }) => {
                  const isSelected = selected === historyItem.activityId;
                  const isPresent = historyItem.attendanceStatus === "present";

                  return (
                    <article
                      className="panel"
                      key={historyItem.registrationId}
                      style={{ marginBottom: 0 }}
                    >
                      <div className="card-tags" style={{ marginBottom: "10px" }}>
                        <span className="eyebrow">{historyItem.category}</span>
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          {isSelected && <span className="pill">Đang chọn</span>}
                          <span
                            className={`status ${isPresent ? "status-open" : "status-cancelled"}`}
                          >
                            {isPresent ? "Có mặt" : "Vắng mặt"}
                          </span>
                          {eligibility.state === "submitted" && (
                            <span className="pill">Đã gửi phản hồi</span>
                          )}
                          {eligibility.state === "lookup_error" && (
                            <span className="pill">Không thể kiểm tra phản hồi</span>
                          )}
                        </div>
                      </div>

                      <h2 style={{ marginBottom: "8px" }}>
                        <Link
                          className="text-link"
                          href={`/sinh-vien/hoat-dong/${historyItem.activityId}`}
                        >
                          {historyItem.activityTitle}
                        </Link>
                      </h2>

                      <p className="muted" style={{ fontSize: "13px", marginBottom: "12px" }}>
                        Ngày tổ chức: {formatDate(historyItem.startsAt)} · Số giờ ghi nhận:{" "}
                        <strong>{formatHours(historyItem.recordedHours)} giờ</strong>
                      </p>

                      {eligibility.state === "eligible" && (
                        <FeedbackForm
                          activityId={historyItem.activityId}
                          activityTitle={historyItem.activityTitle}
                        />
                      )}

                      {eligibility.state === "submitted" && eligibility.feedback && (
                        <div
                          style={{
                            padding: "14px 16px",
                            borderRadius: "8px",
                            background: "#f4f7f7",
                            border: "1px solid var(--line)",
                          }}
                        >
                          <div className="card-tags" style={{ marginBottom: "8px" }}>
                            <strong>Đánh giá của bạn</strong>
                            <span className="pill">{eligibility.feedback.rating}/5 ★</span>
                          </div>
                          <p style={{ marginBottom: "8px", whiteSpace: "pre-line" }}>
                            {eligibility.feedback.comment}
                          </p>
                          <small>Gửi lúc {formatDateTime(eligibility.feedback.createdAt)}</small>
                        </div>
                      )}

                      {eligibility.state === "lookup_error" && (
                        <div>
                          <p role="alert" className="notice" style={{ marginBottom: "10px" }}>
                            {eligibility.reason}
                          </p>
                          <Link
                            className="text-link"
                            href={studentFeedbackHref({
                              activity: historyItem.activityId,
                              page: overview.page,
                            })}
                          >
                            Thử kiểm tra lại
                          </Link>
                        </div>
                      )}

                      {eligibility.state !== "eligible" &&
                        eligibility.state !== "submitted" &&
                        eligibility.state !== "lookup_error" && (
                          <p className="form-note" style={{ marginBottom: 0 }}>
                            {eligibility.reason}
                          </p>
                        )}
                    </article>
                  );
                })}
              </div>

              {(overview.totalCount > overview.pageSize || overview.page > 1) && (
                <nav aria-label="Phân trang hoạt động đã hoàn thành" className="pagination">
                  {overview.page > 1 && (
                    <Link
                      className="button button-secondary"
                      href={studentFeedbackHref({
                        activity: selected,
                        page: overview.page - 1,
                      })}
                    >
                      Trang trước
                    </Link>
                  )}
                  {overview.page * overview.pageSize < overview.totalCount && (
                    <Link
                      className="button button-secondary"
                      href={studentFeedbackHref({
                        activity: selected,
                        page: overview.page + 1,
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
    </>
  );
}
