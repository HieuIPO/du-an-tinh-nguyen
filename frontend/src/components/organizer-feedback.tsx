"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  MessageSquareText,
  Star,
  UserRound,
} from "lucide-react";
import type { Activity } from "@/types/domain";

type FeedbackItem = {
  name: string;
  code: string;
  rating: number;
  comment: string;
  date: string;
};

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function StarRow({ rating }: { rating: number }) {
  return (
    <span className="fb-stars" aria-label={`${rating} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={14}
          fill={n <= rating ? "#f59e0b" : "none"}
          stroke={n <= rating ? "#f59e0b" : "#cbd5e1"}
          aria-hidden="true"
        />
      ))}
      <strong>{rating},0</strong>
    </span>
  );
}

export function OrganizerFeedback({
  apiMode = true,
  apiActivities,
  apiSelectedId,
  apiFeedback,
}: {
  apiMode?: boolean;
  apiActivities?: Activity[];
  apiSelectedId?: string;
  apiFeedback?: { total: number; avg: string; items: FeedbackItem[] };
}) {
  const router = useRouter();
  const activityPool = apiActivities ?? [];
  const [activityId, setActivityId] = useState(apiSelectedId || activityPool[0]?.id || "");

  if (apiMode && activityPool.length === 0) {
    return (
      <div className="fb-page">
        <header className="fb-head">
          <p className="fb-eyebrow">BAN TỔ CHỨC</p>
          <div className="fb-title-row">
            <Link href="/ban-to-chuc/tong-quan" className="fb-mobile-back" aria-label="Quay lại Tổng quan">
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
            <h1>Phản hồi</h1>
            <TitleSparkle />
          </div>
          <span className="fb-accent-bar" aria-hidden="true" />
          <p>Xem đánh giá và góp ý của sinh viên về các hoạt động đã diễn ra.</p>
        </header>
        <section className="panel" style={{ padding: "28px 24px", textAlign: "center", display: "grid", gap: 10, justifyItems: "center" }}>
          <MessageSquareText size={28} style={{ color: "var(--primary)" }} aria-hidden="true" />
          <h2 style={{ fontSize: 18, margin: 0 }}>Chưa có hoạt động đã diễn ra</h2>
          <p style={{ margin: 0, color: "var(--text-secondary)", maxWidth: 520 }}>
            Phản hồi của sinh viên chỉ hiển thị cho các hoạt động đã diễn ra hoặc đã hoàn thành.
          </p>
        </section>
      </div>
    );
  }

  const data = apiFeedback ?? { total: 0, avg: "– / 5", items: [] };

  return (
    <div className="fb-page">
      <header className="fb-head">
        <p className="fb-eyebrow">BAN TỔ CHỨC</p>
        <div className="fb-title-row">
          <Link href="/ban-to-chuc/tong-quan" className="fb-mobile-back" aria-label="Quay lại Tổng quan">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1>Phản hồi</h1>
          <TitleSparkle />
        </div>
        <span className="fb-accent-bar" aria-hidden="true" />
        <p>Xem đánh giá và góp ý của sinh viên về các hoạt động tình nguyện.</p>
      </header>

      <div className="fb-top-row">
        <div className="fb-selector-group">
          <label htmlFor="fb-activity-select">Chọn hoạt động</label>
          <div className="fb-select-box">
            <CalendarDays size={16} aria-hidden="true" />
            <select
              id="fb-activity-select"
              value={activityId}
              onChange={(e) => {
                const nextId = e.target.value;
                setActivityId(nextId);
                if (apiMode) {
                  router.push(`/ban-to-chuc/phan-hoi?activity=${nextId}`);
                }
              }}
            >
              {activityPool.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="fb-kpis">
          <article className="fb-kpi-card">
            <span className="fb-kpi-icon is-green" aria-hidden="true">
              <MessageSquareText size={20} />
            </span>
            <div>
              <span>Tổng phản hồi</span>
              <strong>{data.total}</strong>
            </div>
          </article>

          <article className="fb-kpi-card">
            <span className="fb-kpi-icon is-amber" aria-hidden="true">
              <Star size={20} fill="#f59e0b" stroke="#f59e0b" />
            </span>
            <div>
              <span>Đánh giá TB trang hiện tại</span>
              <strong>{data.avg}</strong>
            </div>
          </article>
        </div>
      </div>

      {data.items.length === 0 ? (
        <section className="fb-empty-card" aria-label="Chưa có phản hồi">
          <span className="fb-empty-icon" aria-hidden="true">
            <MessageSquareText size={32} />
          </span>
          <h2>Chưa có phản hồi</h2>
          <p>Hoạt động này chưa có phản hồi nào từ sinh viên.</p>
        </section>
      ) : (
        <>
          <section className="fb-table-card" aria-label="Danh sách phản hồi">
            <div className="fb-table-scroll">
              <table className="fb-table">
                <thead>
                  <tr>
                    <th className="fb-col-check">
                      <input type="checkbox" aria-label="Chọn tất cả" />
                    </th>
                    <th>Sinh viên</th>
                    <th>Đánh giá</th>
                    <th>Góp ý</th>
                    <th>Ngày gửi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item.code}>
                      <td className="fb-col-check">
                        <input type="checkbox" aria-label={`Chọn ${item.name}`} />
                      </td>
                      <td>
                        <div className="fb-student-cell">
                          <span className="fb-avatar" aria-hidden="true">
                            <UserRound size={15} />
                          </span>
                          <div>
                            <strong>{item.name}</strong>
                            <small>{item.code}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StarRow rating={item.rating} />
                      </td>
                      <td className="fb-comment-cell">{item.comment}</td>
                      <td className="fb-date-cell">{item.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="fb-mobile-list">
            {data.items.map((item) => (
              <article key={item.code} className="fb-mobile-card">
                <div className="fb-mobile-top">
                  <div className="fb-student-cell">
                    <span className="fb-avatar" aria-hidden="true">
                      <UserRound size={15} />
                    </span>
                    <div>
                      <strong>{item.name}</strong>
                      <small>{item.date}</small>
                    </div>
                  </div>
                  <StarRow rating={item.rating} />
                </div>
                <p className="fb-mobile-comment">{item.comment}</p>
              </article>
            ))}
          </div>

          <p className="fb-pagination">Đang hiển thị {data.items.length} phản hồi của trang dữ liệu hiện tại (tổng {data.total} phản hồi).</p>
        </>
      )}
    </div>
  );
}
