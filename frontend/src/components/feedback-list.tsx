import { formatDateTime, type FeedbackItem } from "@/lib/report-contract";

interface FeedbackListProps {
  activityTitle: string;
  items: FeedbackItem[];
  totalCount: number;
  isDemo: boolean;
  isCompleted?: boolean;
}

export function FeedbackList({
  activityTitle,
  items,
  totalCount,
  isDemo,
  isCompleted,
}: FeedbackListProps) {
  const averageRating = items.length > 0
    ? new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(
        items.reduce((sum, item) => sum + item.rating, 0) / items.length,
      )
    : null;

  return (
    <section aria-labelledby="feedback-list-heading">
      <div className="list-heading">
        <h2 id="feedback-list-heading">Phản hồi cho: {activityTitle}</h2>
        <span>
          {isDemo
            ? "Dữ liệu mẫu"
            : averageRating
              ? `${totalCount} phản hồi · Trung bình trang này ${averageRating}/5`
              : `${totalCount} phản hồi`}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="empty-state" style={{ padding: "28px 16px" }}>
          <span className="empty-symbol" aria-hidden="true">
            ✎
          </span>
          <h3>Chưa có phản hồi nào</h3>
          <p>
            {isDemo
              ? "Bản xem trước mẫu chưa có phản hồi thật. Kết nối DATA_MODE=api để đọc ý kiến sinh viên sau khi chốt giờ."
              : isCompleted === false
                ? "Hoạt động này chưa kết thúc và chốt giờ nên sinh viên chưa thể gửi phản hồi."
                : "Chưa có sinh viên nào gửi góp ý cho hoạt động này."}
          </p>
        </div>
      ) : (
        <div className="item-stack">
          {items.map((item) => (
            <article className="panel" key={item.id} style={{ marginBottom: 0 }}>
              <div className="card-tags" style={{ marginBottom: "10px" }}>
                <strong>{item.studentName}</strong>
                <span className="pill">{item.rating}/5 ★</span>
              </div>
              <p style={{ marginBottom: "10px", whiteSpace: "pre-line" }}>{item.comment}</p>
              <small>Gửi lúc {formatDateTime(item.createdAt)}</small>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
