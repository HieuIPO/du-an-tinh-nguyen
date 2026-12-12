"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { markAllNoticesRead, markNoticeRead } from "@/app/(portal)/notification-actions";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { matchesText } from "@/lib/foundation";

type NotifType = "approval" | "reminder" | "result";
type NotifGroup = "Hôm nay" | "Hôm qua" | "Trước đó";

export type NotificationItem = {
  id: string;
  group: NotifGroup;
  type: NotifType;
  title: string;
  body: string;
  time: string;
  href: string;
  read: boolean;
};

const initialNotifications: NotificationItem[] = [
  {
    id: "n-1",
    group: "Hôm nay",
    type: "approval",
    title: "Đăng ký tham gia đã được duyệt",
    body: 'Đăng ký của bạn cho hoạt động "Chủ nhật xanh" đã được Ban Tổ chức duyệt. Hãy xem thông tin chi tiết và chuẩn bị tham gia nhé!',
    time: "10:24",
    href: "/sinh-vien/hoat-dong/chu-nhat-xanh",
    read: false,
  },
  {
    id: "n-2",
    group: "Hôm nay",
    type: "reminder",
    title: "Nhắc lịch hoạt động sắp diễn ra",
    body: 'Hoạt động "Ngày hội hiến máu" sẽ diễn ra vào Thứ Tư, 17/12/2026 (07:30 – 11:30) tại Nhà đa năng – Trường ĐH Đồng Tháp. Đừng quên nhé!',
    time: "08:00",
    href: "/sinh-vien/hoat-dong/hien-mau",
    read: false,
  },
  {
    id: "n-3",
    group: "Hôm qua",
    type: "result",
    title: "Cập nhật kết quả tham gia",
    body: 'Bạn đã hoàn thành hoạt động "Tiếp sức mùa thi". Số giờ tình nguyện đã được xác nhận: 16 giờ.',
    time: "16:42",
    href: "/sinh-vien/hoat-dong/tiep-suc",
    read: true,
  },
  {
    id: "n-4",
    group: "Trước đó",
    type: "approval",
    title: "Đăng ký tham gia đã được xác nhận",
    body: 'Đăng ký của bạn cho hoạt động "Trồng cây vì một Việt Nam xanh" đã được ghi nhận. Chúng tôi sẽ thông báo kết quả duyệt sớm nhất.',
    time: "18:05, 18/03/2025",
    href: "/sinh-vien/hoat-dong/trong-cay",
    read: true,
  },
];

const groupOrder: NotifGroup[] = ["Hôm nay", "Hôm qua", "Trước đó"];

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function NotifIcon({ type }: { type: NotifType }) {
  if (type === "reminder") return <CalendarClock size={18} aria-hidden="true" />;
  if (type === "result") return <BarChart3 size={18} aria-hidden="true" />;
  return <CheckCircle2 size={18} aria-hidden="true" />;
}

export function StudentNotifications({
  apiMode = false,
  apiItems,
}: {
  apiMode?: boolean;
  apiItems?: NotificationItem[];
}) {
  const [items, setItems] = useState<NotificationItem[]>(apiMode && apiItems ? apiItems : initialNotifications);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | NotifType>("all");
  const [readTab, setReadTab] = useState<"all" | "unread" | "read">("all");
  const [, startTransition] = useTransition();

  const unreadCount = items.filter((i) => !i.read).length;

  const filtered = items.filter((item) => {
    if (typeFilter !== "all" && item.type !== typeFilter) return false;
    if (readTab === "unread" && item.read) return false;
    if (readTab === "read" && !item.read) return false;
    if (query.trim() && !matchesText(`${item.title} ${item.body}`, query)) return false;
    return true;
  });

  function markAllRead() {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    if (apiMode) {
      startTransition(async () => {
        await markAllNoticesRead({ error: "", success: "" });
      });
    }
  }

  function markOneRead(id: string) {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
    if (apiMode) {
      startTransition(async () => {
        await markNoticeRead(id, { error: "", success: "" });
      });
    }
  }

  return (
    <div className="notif-page">
      <header className="notif-header">
        <div className="notif-title-row">
          <Link href="/sinh-vien/dang-ky" className="notif-mobile-back" aria-label="Quay lại Hoạt động của tôi">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1>Thông báo</h1>
          <TitleSparkle />
        </div>
        <span className="notif-accent-bar" aria-hidden="true" />
        <p>Cập nhật mới nhất về đăng ký, lịch hoạt động và kết quả tham gia của bạn.</p>
      </header>

      <div className="notif-toolbar">
        <label className="notif-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tiêu đề, nội dung thông báo..."
            aria-label="Tìm theo tiêu đề, nội dung thông báo"
          />
        </label>

        <div className="notif-select-wrap">
          <SlidersHorizontal size={16} aria-hidden="true" />
          <select
            aria-label="Lọc theo loại thông báo"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | NotifType)}
          >
            <option value="all">Tất cả loại thông báo</option>
            <option value="approval">Duyệt đăng ký</option>
            <option value="reminder">Nhắc lịch</option>
            <option value="result">Kết quả tham gia</option>
          </select>
        </div>

        <button
          type="button"
          className="notif-mark-all"
          onClick={markAllRead}
          disabled={unreadCount === 0}
        >
          <Check size={15} aria-hidden="true" />
          Đánh dấu tất cả đã đọc
        </button>
      </div>

      <div className="notif-mobile-tabs" role="tablist" aria-label="Lọc trạng thái đọc">
        <button
          type="button"
          role="tab"
          aria-selected={readTab === "all"}
          className={readTab === "all" ? "is-active" : undefined}
          onClick={() => setReadTab("all")}
        >
          Tất cả
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={readTab === "unread"}
          className={readTab === "unread" ? "is-active" : undefined}
          onClick={() => setReadTab("unread")}
        >
          Chưa đọc ({unreadCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={readTab === "read"}
          className={readTab === "read" ? "is-active" : undefined}
          onClick={() => setReadTab("read")}
        >
          Đã đọc
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="notif-empty">
          <p>Không có thông báo nào phù hợp với bộ lọc hiện tại.</p>
        </div>
      ) : (
        <div className="notif-groups">
          {groupOrder.map((groupName) => {
            const groupItems = filtered.filter((item) => item.group === groupName);
            if (groupItems.length === 0) return null;
            return (
              <section key={groupName} className="notif-group">
                <h2>{groupName}</h2>
                <div className="notif-list">
                  {groupItems.map((item) => (
                    <article
                      key={item.id}
                      className={`notif-card${item.read ? "" : " is-unread"}`}
                      onClick={() => markOneRead(item.id)}
                    >
                      <div className="notif-card-left">
                        <span className={`notif-dot${item.read ? " is-hidden" : ""}`} aria-hidden="true" />
                        <div className="notif-icon-circle">
                          <NotifIcon type={item.type} />
                        </div>
                        <div className="notif-card-body">
                          <h3>{item.title}</h3>
                          <p>{item.body}</p>
                        </div>
                      </div>

                      <div className="notif-card-right">
                        <time>{item.time}</time>
                        <Link className="notif-action-link" href={item.href}>
                          Xem hoạt động <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
