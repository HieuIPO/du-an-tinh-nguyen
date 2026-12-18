"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CalendarDays, CheckCircle2, Clock3, MessageSquareText, Star } from "lucide-react";
import { submitFeedback, type FeedbackActionResult } from "@/app/(portal)/sinh-vien/phan-hoi/actions";
import { studentFeedbackHref, type StudentFeedbackEntry } from "@/lib/report-contract";
import type { StudentFeedbackSelectionCheck } from "@/lib/server/report-service";
import { dateLabel } from "@/lib/ui-format";

const initialFeedbackState: FeedbackActionResult = { error: "", success: "" };

function FeedbackForm({ activityId, disabled }: { activityId: string; disabled: boolean }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [state, action, pending] = useActionState(submitFeedback.bind(null, activityId), initialFeedbackState);

  useEffect(() => {
    if (state.success) {
      router.refresh();
    }
  }, [state.success, router]);

  return (
    <form action={action} className="sf-form">
      <input type="hidden" name="rating" value={rating} />
      <div className="sf-stars" role="group" aria-label="Đánh giá mức độ hài lòng">
        <span className="sf-stars-label">Đánh giá:</span>
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            className={`sf-star-btn${value <= rating ? " is-active" : ""}`}
            aria-label={`${value} sao`}
            aria-pressed={value === rating}
            onClick={() => setRating(value)}
          >
            <Star size={18} fill={value <= rating ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        ))}
        <span className="sf-stars-score">{rating}/5</span>
      </div>

      <label htmlFor={`feedback-comment-${activityId}`} className="sr-only">
        Nội dung góp ý
      </label>
      <textarea
        id={`feedback-comment-${activityId}`}
        name="comment"
        rows={3}
        required
        minLength={1}
        maxLength={1000}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Chia sẻ cảm nhận hoặc góp ý cho Ban tổ chức..."
        disabled={disabled || pending}
      />

      <div className="sf-form-actions">
        <button type="submit" className="button button-primary button-sm" disabled={disabled || pending}>
          {pending ? "Đang gửi…" : "Gửi phản hồi"}
        </button>
      </div>

      {state.error && (
        <div className="editor-feedback-banner is-error" role="alert">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}
      {state.success && (
        <div className="editor-feedback-banner is-success" role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{state.success}</span>
        </div>
      )}
    </form>
  );
}

export function StudentFeedback({
  isDemo,
  entries,
  page,
  totalPages,
  selectedActivityId,
  selectedCheck,
  error,
}: {
  isDemo: boolean;
  entries: StudentFeedbackEntry[];
  page: number;
  totalPages: number;
  selectedActivityId?: string;
  selectedCheck: StudentFeedbackSelectionCheck | null;
  error: string;
}) {
  return (
    <div className="sf-page">
      <header className="history-header">
        <div className="history-title-row">
          <Link href="/sinh-vien/lich-su" className="history-mobile-back" aria-label="Quay lại Lịch sử và số giờ">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1>Phản hồi hoạt động</h1>
        </div>
        <p>Gửi đánh giá và góp ý cho các hoạt động bạn đã hoàn thành và được xác nhận có mặt.</p>
      </header>

      {isDemo && (
        <div className="editor-feedback-banner is-error" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>Chế độ bản mẫu không hỗ trợ gửi phản hồi lên hệ thống.</span>
        </div>
      )}

      {error && (
        <div className="editor-feedback-banner is-error" role="alert">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {selectedCheck && (
        <div className="editor-feedback-banner is-error" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            {selectedCheck.error ||
              selectedCheck.eligibility?.reason ||
              "Hoạt động được chọn hiện chưa đủ điều kiện gửi phản hồi."}
          </span>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="history-empty">
          <MessageSquareText size={30} aria-hidden="true" />
          <p>Bạn chưa có hoạt động đã hoàn thành nào để gửi phản hồi.</p>
          <Link className="button button-primary" href="/sinh-vien/hoat-dong">
            Khám phá hoạt động
          </Link>
        </div>
      ) : (
        <div className="sf-list">
          {entries.map((entry) => {
            const { historyItem: item, eligibility } = entry;
            const isHighlighted = selectedActivityId && item.activityId === selectedActivityId;
            return (
              <article key={item.registrationId} className={`panel sf-card${isHighlighted ? " is-highlighted" : ""}`}>
                <div className="sf-card-head">
                  <div>
                    <span className="pill">{item.category}</span>
                    <h2>
                      <Link href={`/sinh-vien/hoat-dong/${item.activityId}`}>{item.activityTitle}</Link>
                    </h2>
                    <div className="sf-card-meta">
                      <span>
                        <CalendarDays size={14} aria-hidden="true" />
                        {dateLabel(item.startsAt)}
                      </span>
                      <span>
                        <Clock3 size={14} aria-hidden="true" />
                        {item.recordedHours} giờ đã ghi nhận
                      </span>
                    </div>
                  </div>

                  <span
                    className={`history-result-pill${
                      item.attendanceStatus === "present" ? "" : " is-active"
                    }`}
                  >
                    {item.attendanceStatus === "present" ? "Có mặt" : "Vắng mặt"}
                  </span>
                </div>

                {eligibility.state === "submitted" && eligibility.feedback ? (
                  <div className="sf-submitted">
                    <div className="sf-submitted-head">
                      <span className="sf-submitted-badge">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Đã gửi phản hồi
                      </span>
                      <div className="sf-stars-readonly" aria-label={`Đã đánh giá ${eligibility.feedback.rating} trên 5 sao`}>
                        {[1, 2, 3, 4, 5].map((value) => (
                          <Star
                            key={value}
                            size={15}
                            fill={value <= eligibility.feedback!.rating ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      <small>{dateLabel(eligibility.feedback.createdAt)}</small>
                    </div>
                    <p>{eligibility.feedback.comment}</p>
                  </div>
                ) : eligibility.state === "eligible" ? (
                  <FeedbackForm activityId={item.activityId} disabled={isDemo} />
                ) : (
                  <p className="form-note" style={{ marginTop: 0 }}>
                    {eligibility.reason}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="sf-pagination" aria-label="Phân trang phản hồi">
          {page > 1 ? (
            <Link
              className="button button-secondary button-sm"
              href={studentFeedbackHref({ activity: selectedActivityId, page: page - 1 })}
            >
              Trang trước
            </Link>
          ) : (
            <span />
          )}
          <span>
            Trang {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              className="button button-secondary button-sm"
              href={studentFeedbackHref({ activity: selectedActivityId, page: page + 1 })}
            >
              Trang sau
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
