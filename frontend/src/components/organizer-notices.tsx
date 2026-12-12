"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Eye,
  Megaphone,
  Plus,
  Search,
  Send,
  X,
} from "lucide-react";
import { activities } from "@/data/mock";

type SentNotice = {
  id: string;
  activityId: string;
  activityTitle: string;
  title: string;
  body: string;
  sentAt: string;
};

const initialSentNotices: SentNotice[] = [
  {
    id: "on-1",
    activityId: "chu-nhat-xanh",
    activityTitle: "Chủ nhật xanh – Vì môi trường xanh",
    title: "Nhắc nhở tham gia hoạt động",
    body: "Nhắc các bạn mang theo găng tay, khẩu trang và bình nước cá nhân để tham gia hoạt động ngày mai nhé!",
    sentAt: "23/03/2025 10:24",
  },
  {
    id: "on-2",
    activityId: "hien-mau",
    activityTitle: "Ngày hội hiến máu nhân đạo",
    title: "Thông tin chuẩn bị",
    body: "Các bạn nhớ ăn sáng đầy đủ và mang theo CCCD/thẻ sinh viên khi đến Nhà đa năng.",
    sentAt: "20/03/2025 16:17",
  },
  {
    id: "on-3",
    activityId: "tiep-suc",
    activityTitle: "Tiếp sức mùa thi 2027",
    title: "Cập nhật thời gian",
    body: "Thời gian tập trung ca sáng được điều chỉnh sớm hơn 15 phút tại cổng chính.",
    sentAt: "18/06/2025 09:03",
  },
  {
    id: "on-4",
    activityId: "trong-cay",
    activityTitle: "Trồng cây vì một Việt Nam xanh",
    title: "Hướng dẫn tham gia",
    body: "Ban tổ chức đã chuẩn bị sẵn cây giống và dụng cụ tại điểm tập kết.",
    sentAt: "15/01/2025 14:20",
  },
];

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function OrganizerNotices() {
  const [sentItems, setSentItems] = useState<SentNotice[]>(initialSentNotices);
  const [filterActivityId, setFilterActivityId] = useState("all");
  const [targetActivityId, setTargetActivityId] = useState(activities[0].id);
  const [message, setMessage] = useState(
    "Nhắc các bạn mang theo găng tay, khẩu trang và bình nước cá nhân để tham gia hoạt động ngày mai nhé!",
  );
  const [showPreview, setShowPreview] = useState(true);
  const [sentToast, setSentToast] = useState(false);

  const selectedActivity = activities.find((a) => a.id === targetActivityId) ?? activities[0];
  const visibleSent = sentItems.filter((item) => filterActivityId === "all" || item.activityId === filterActivityId);

  function handleSend() {
    if (!message.trim()) return;
    const newNotice: SentNotice = {
      id: `on-${Date.now()}`,
      activityId: selectedActivity.id,
      activityTitle: selectedActivity.title,
      title: "Nhắc nhở tham gia hoạt động",
      body: message.trim(),
      sentAt: "Vừa xong",
    };
    setSentItems((prev) => [newNotice, ...prev]);
    setSentToast(true);
    setShowPreview(false);
  }

  return (
    <div className="orgn-page">
      <div className="orgn-head">
        <div>
          <p className="orgn-eyebrow">BAN TỔ CHỨC</p>
          <div className="orgn-title-row">
            <Link href="/ban-to-chuc/tong-quan" className="orgn-mobile-back" aria-label="Quay lại Tổng quan">
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
            <h1>Thông báo</h1>
            <TitleSparkle />
          </div>
          <span className="orgn-accent-bar" aria-hidden="true" />
          <p>Gửi và quản lý các thông báo tới sinh viên tham gia hoạt động.</p>
        </div>

        {sentToast && (
          <div className="orgn-toast" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>Đã gửi thông báo thành công!</span>
            <button type="button" aria-label="Đóng thông báo" onClick={() => setSentToast(false)}>
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="orgn-grid">
        <section className="orgn-sent-col" aria-label="Danh sách thông báo đã gửi">
          <h2 className="orgn-col-title">Danh sách thông báo đã gửi</h2>

          <div className="orgn-filter-box">
            <Search size={16} aria-hidden="true" />
            <select
              aria-label="Lọc thông báo theo hoạt động"
              value={filterActivityId}
              onChange={(e) => setFilterActivityId(e.target.value)}
            >
              <option value="all">Tất cả hoạt động</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>

          <div className="orgn-sent-list">
            {visibleSent.map((item) => (
              <article key={item.id} className="orgn-sent-card">
                <span className="orgn-sent-icon" aria-hidden="true">
                  <Megaphone size={18} />
                </span>
                <div className="orgn-sent-body">
                  <h3>{item.title}</h3>
                  <p className="orgn-sent-activity">
                    <CalendarDays size={13} aria-hidden="true" />
                    {item.activityTitle}
                  </p>
                  <p className="orgn-sent-time">
                    <CalendarDays size={13} aria-hidden="true" />
                    {item.sentAt}
                  </p>
                </div>
                <span className="orgn-sent-pill">Đã gửi</span>
              </article>
            ))}
          </div>

          <a href="#orgn-compose" className="button button-primary full-width orgn-mobile-create">
            <Plus size={16} aria-hidden="true" />
            Tạo thông báo mới
          </a>
        </section>

        <section id="orgn-compose" className="orgn-compose-col" aria-label="Tạo thông báo mới">
          <div className="orgn-card">
            <h2>Tạo thông báo mới</h2>

            <div className="orgn-field">
              <label htmlFor="orgn-target-activity">Hoạt động</label>
              <div className="orgn-select-box">
                <CalendarDays size={16} aria-hidden="true" />
                <select
                  id="orgn-target-activity"
                  value={targetActivityId}
                  onChange={(e) => setTargetActivityId(e.target.value)}
                >
                  {activities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="orgn-field">
              <label htmlFor="orgn-message">Nội dung thông báo</label>
              <div className="orgn-textarea-wrap">
                <textarea
                  id="orgn-message"
                  rows={4}
                  maxLength={500}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setSentToast(false);
                  }}
                />
                <span className="orgn-char-count">{message.length} / 500</span>
              </div>
            </div>

            <div className="orgn-compose-actions">
              <button type="button" className="orgn-btn-preview" onClick={() => setShowPreview(true)}>
                <Eye size={15} aria-hidden="true" />
                Kiểm tra trước khi gửi
              </button>
              <button
                type="button"
                className="orgn-btn-send-muted"
                disabled={!message.trim()}
                onClick={handleSend}
              >
                <Send size={15} aria-hidden="true" />
                Gửi thông báo
              </button>
            </div>
          </div>

          {showPreview && (
            <div className="orgn-card orgn-preview-card" aria-label="Kiểm tra trước khi gửi">
              <div className="orgn-preview-head">
                <h3>Kiểm tra trước khi gửi</h3>
                <button type="button" aria-label="Đóng xem trước" onClick={() => setShowPreview(false)}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="orgn-preview-box">
                <div className="orgn-preview-title">
                  <span className="orgn-sent-icon" aria-hidden="true">
                    <Megaphone size={17} />
                  </span>
                  <div>
                    <strong>Nhắc nhở tham gia hoạt động</strong>
                    <span>{selectedActivity.title}</span>
                  </div>
                </div>
                <p>{message.trim() || "Chưa có nội dung thông báo."}</p>
              </div>

              <div className="orgn-preview-actions">
                <button type="button" className="orgn-btn-back" onClick={() => setShowPreview(false)}>
                  Quay lại chỉnh sửa
                </button>
                <button
                  type="button"
                  className="button button-primary orgn-btn-confirm-send"
                  disabled={!message.trim()}
                  onClick={handleSend}
                >
                  <Send size={15} aria-hidden="true" />
                  Gửi thông báo
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
