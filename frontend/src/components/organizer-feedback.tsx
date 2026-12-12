"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MessageSquareText,
  Star,
  UserRound,
} from "lucide-react";
import { activities } from "@/data/mock";
import type { Activity } from "@/types/domain";

type FeedbackItem = {
  name: string;
  code: string;
  rating: number;
  comment: string;
  date: string;
};

const feedbackByActivity: Record<string, { total: number; avg: string; items: FeedbackItem[] }> = {
  "chu-nhat-xanh": {
    total: 24,
    avg: "4,8 / 5",
    items: [
      {
        name: "Nguyễn Hoàng Nam",
        code: "22110001",
        rating: 5,
        comment: "Hoạt động rất ý nghĩa, tổ chức rất chu đáo ạ!",
        date: "23/03/2025 10:24",
      },
      {
        name: "Trần Thị Ngọc Ánh",
        code: "22110027",
        rating: 5,
        comment: "Em học hỏi được nhiều, mong có thêm các buổi tương tự.",
        date: "23/03/2025 09:58",
      },
      {
        name: "Lê Minh Đức",
        code: "22110045",
        rating: 4,
        comment: "Nên chuẩn bị thêm dụng cụ nhặt rác ở khu vực xa hơn.",
        date: "22/03/2025 21:07",
      },
      {
        name: "Phạm Quỳnh Như",
        code: "22110063",
        rating: 5,
        comment: "Không khí rất vui và gắn kết. Cảm ơn BTC!",
        date: "22/03/2025 20:11",
      },
      {
        name: "Đỗ Thành Đạt",
        code: "22110078",
        rating: 4,
        comment: "Thời gian hơi ngắn, mong lần sau kéo dài hơn một chút.",
        date: "22/03/2025 19:36",
      },
    ],
  },
  "hien-mau": {
    total: 18,
    avg: "4,9 / 5",
    items: [
      {
        name: "Võ Thị Thanh Trúc",
        code: "22110089",
        rating: 5,
        comment: "Khâu hướng dẫn và tiếp nước cho người hiến máu rất chu đáo.",
        date: "18/12/2026 11:20",
      },
      {
        name: "Huỳnh Gia Khánh",
        code: "22110033",
        rating: 5,
        comment: "Đội ngũ điều phối nhanh nhẹn, không phải chờ lâu.",
        date: "18/12/2026 10:45",
      },
    ],
  },
  "tiep-suc": {
    total: 0,
    avg: "– / 5",
    items: [],
  },
  "trong-cay": {
    total: 12,
    avg: "4,7 / 5",
    items: [
      {
        name: "Nguyễn Thảo Vy",
        code: "22110092",
        rating: 5,
        comment: "Buổi trồng cây rất vui, được hướng dẫn kỹ thuật chăm sóc cây tận tình.",
        date: "24/11/2026 09:15",
      },
    ],
  },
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
  apiMode = false,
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
  const activityPool = apiMode ? (apiActivities ?? []) : activities;
  const [activityId, setActivityId] = useState(apiSelectedId || activityPool[0]?.id || "");
  const [pageSize, setPageSize] = useState("10");
  const [currentPage, setCurrentPage] = useState(1);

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

  const data = apiMode && apiFeedback
    ? apiFeedback
    : (feedbackByActivity[activityId] ?? { total: 0, avg: "– / 5", items: [] });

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
                setCurrentPage(1);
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
              <span>Đánh giá TB</span>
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

          <div className="fb-pagination">
            <div className="fb-page-size">
              <span>Hiển thị</span>
              <select aria-label="Số dòng hiển thị" value={pageSize} onChange={(e) => setPageSize(e.target.value)}>
                <option value="10">10</option>
                <option value="20">20</option>
              </select>
              <span>
                1 – {data.items.length} / {data.total}
              </span>
            </div>

            <div className="fb-page-nums">
              <button type="button" aria-label="Trang trước" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={currentPage === n ? "is-active" : undefined}
                  onClick={() => setCurrentPage(n)}
                >
                  {n}
                </button>
              ))}
              <button type="button" aria-label="Trang sau" onClick={() => setCurrentPage((p) => Math.min(3, p + 1))}>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
