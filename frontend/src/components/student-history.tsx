"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Info,
  Layers,
  Search,
} from "lucide-react";
import { certificateDownloadName, certificateFileBffPath } from "@/lib/certificate-contract";
import { matchesText } from "@/lib/foundation";
import type { HistorySummary } from "@/types/domain";
import { dateLabel, timeLabel } from "@/lib/ui-format";

type HistoryTab = "completed" | "active" | "cancelled";

type HistoryItem = {
  id: string;
  registrationId?: string;
  certificateId?: string | null;
  certificateAnchorStatus?: string | null;
  tab: HistoryTab;
  title: string;
  image: string;
  dateLabel: string;
  timeRange: string;
  year: string;
  resultLabel: string;
  expectedHours: number;
  confirmedHours: number | null;
};

const historyItems: HistoryItem[] = [
  {
    id: "trong-cay-2025",
    tab: "completed",
    title: "Trồng cây vì cộng đồng",
    image: "/volunteer/banner.jpg",
    dateLabel: "CN, 16/03/2025",
    timeRange: "07:00 – 11:00",
    year: "2025",
    resultLabel: "Hoàn thành",
    expectedHours: 4,
    confirmedHours: 4,
  },
  {
    id: "ho-tro-cong-dong-2025",
    tab: "completed",
    title: "Hỗ trợ cộng đồng địa phương",
    image: "/volunteer/chu-nhat-xanh.jpg",
    dateLabel: "Thứ Bảy, 08/03/2025",
    timeRange: "08:00 – 16:00",
    year: "2025",
    resultLabel: "Hoàn thành",
    expectedHours: 8,
    confirmedHours: 8,
  },
  {
    id: "xuan-tinh-nguyen-2025",
    tab: "completed",
    title: "Xuân tình nguyện 2025",
    image: "/volunteer/tiep-suc-mua-thi.jpg",
    dateLabel: "Thứ Bảy, 18/01/2025",
    timeRange: "08:00 – 17:00",
    year: "2025",
    resultLabel: "Hoàn thành",
    expectedHours: 24,
    confirmedHours: 24,
  },
  {
    id: "chu-nhat-xanh",
    tab: "active",
    title: "Chủ nhật xanh – Vì môi trường xanh",
    image: "/volunteer/chu-nhat-xanh.jpg",
    dateLabel: "CN, 14/12/2026",
    timeRange: "07:00 – 11:30",
    year: "2026",
    resultLabel: "Đang tham gia",
    expectedHours: 4,
    confirmedHours: null,
  },
  {
    id: "hien-mau",
    tab: "active",
    title: "Ngày hội hiến máu nhân đạo",
    image: "/volunteer/hien-mau.jpg",
    dateLabel: "Thứ Tư, 17/12/2026",
    timeRange: "07:30 – 11:30",
    year: "2026",
    resultLabel: "Đang tham gia",
    expectedHours: 4,
    confirmedHours: null,
  },
];

const historyTabs: { id: HistoryTab; label: string; count: number }[] = [
  { id: "completed", label: "Đã hoàn thành", count: 3 },
  { id: "active", label: "Đang tham gia", count: 2 },
  { id: "cancelled", label: "Đã hủy", count: 0 },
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

export function StudentHistory({
  apiMode = false,
  apiSummary,
}: {
  apiMode?: boolean;
  apiSummary?: HistorySummary;
}) {
  const [activeTab, setActiveTab] = useState<HistoryTab>("completed");
  const [query, setQuery] = useState("");
  const [timeFilter, setTimeFilter] = useState<string>("all");
  const [resultFilter, setResultFilter] = useState<"all" | "confirmed" | "pending">("all");

  const sourceItems: HistoryItem[] = apiMode && apiSummary
    ? apiSummary.items.map((item) => {
        const parsedYear = new Date(item.startsAt).getFullYear();
        const yearLabel = Number.isFinite(parsedYear) ? String(parsedYear) : "2026";
        const isFinalizedOutcome = item.attendanceStatus === "present" || item.attendanceStatus === "absent";
        return {
          id: item.activityId,
          registrationId: item.registrationId,
          certificateId: item.certificateId ?? null,
          certificateAnchorStatus: item.certificateAnchorStatus ?? null,
          tab: item.attendanceStatus === "present" ? "completed" : item.attendanceStatus === "absent" ? "cancelled" : "active",
          title: item.activityTitle,
          image: "/volunteer/banner.jpg",
          dateLabel: dateLabel(item.startsAt),
          timeRange: `${timeLabel(item.startsAt)} – ${timeLabel(item.endsAt)}`,
          year: yearLabel,
          resultLabel: item.attendanceStatus === "present" ? "Hoàn thành" : item.attendanceStatus === "absent" ? "Vắng mặt" : "Đang tham gia",
          expectedHours: typeof item.expectedHours === "number" && item.expectedHours > 0 ? item.expectedHours : item.recordedHours,
          confirmedHours: isFinalizedOutcome ? item.recordedHours : null,
        };
      })
    : historyItems;

  const availableYears = Array.from(new Set(["2027", "2026", "2025", ...sourceItems.map((i) => i.year)])).sort((a, b) => b.localeCompare(a));

  const tabsToRender = apiMode
    ? [
        { id: "completed" as const, label: "Đã hoàn thành", count: sourceItems.filter((i) => i.tab === "completed").length },
        { id: "active" as const, label: "Đang tham gia", count: sourceItems.filter((i) => i.tab === "active").length },
        { id: "cancelled" as const, label: "Vắng mặt", count: sourceItems.filter((i) => i.tab === "cancelled").length },
      ]
    : historyTabs;

  const totalConfirmed = apiMode && apiSummary ? apiSummary.totalConfirmedHours : 36;
  const completedCount = apiMode && apiSummary ? apiSummary.completedActivitiesCount : 3;

  const filtered = sourceItems.filter((item) => {
    if (item.tab !== activeTab) return false;
    if (query.trim() && !matchesText(item.title, query)) return false;
    if (timeFilter !== "all" && item.year !== timeFilter) return false;
    if (resultFilter === "confirmed" && item.confirmedHours === null) return false;
    if (resultFilter === "pending" && item.confirmedHours !== null) return false;
    return true;
  });

  return (
    <div className="history-page">
      <header className="history-header">
        <div className="history-title-row">
          <Link href="/sinh-vien/dang-ky" className="history-mobile-back" aria-label="Quay lại Hoạt động của tôi">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1>Lịch sử &amp; số giờ</h1>
          <TitleSparkle />
        </div>
        <p>Theo dõi lịch sử tham gia và số giờ tình nguyện đã được xác nhận.</p>
      </header>

      <section className="history-kpis" aria-label="Tổng hợp số giờ">
        <article className="history-kpi-card">
          <div className="history-kpi-icon" aria-hidden="true">
            <Clock3 size={24} />
          </div>
          <div>
            <span>Tổng số giờ đã xác nhận</span>
            <strong>{totalConfirmed} giờ</strong>
          </div>
        </article>

        <article className="history-kpi-card">
          <div className="history-kpi-icon" aria-hidden="true">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <span>Hoạt động đã hoàn thành</span>
            <strong>{completedCount} hoạt động</strong>
          </div>
        </article>
      </section>

      <div className="history-tabs" role="tablist" aria-label="Trạng thái lịch sử">
        {tabsToRender.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={isActive ? "is-active" : undefined}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label} ({tab.count})
            </button>
          );
        })}
      </div>

      <div className="history-filters">
        <label className="history-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên hoạt động..."
            aria-label="Tìm theo tên hoạt động"
          />
        </label>

        <div className="history-select-wrap">
          <CalendarDays size={16} aria-hidden="true" />
          <select
            aria-label="Lọc theo thời gian"
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value)}
          >
            <option value="all">Tất cả thời gian</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                Năm {yr}
              </option>
            ))}
          </select>
        </div>

        <div className="history-select-wrap">
          <Layers size={16} aria-hidden="true" />
          <select
            aria-label="Lọc theo kết quả"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value as "all" | "confirmed" | "pending")}
          >
            <option value="all">Tất cả kết quả</option>
            <option value="confirmed">Đã xác nhận giờ</option>
            <option value="pending">Chưa xác nhận</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="history-empty">
          <p>Không có hoạt động nào phù hợp với bộ lọc hiện tại.</p>
        </div>
      ) : (
        <>
          <div className="history-table-card">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Tên hoạt động</th>
                  <th>Ngày tham gia</th>
                  <th>Kết quả</th>
                  <th>
                    <span className="history-th-info">
                      Giờ dự kiến <Info size={14} aria-hidden="true" />
                    </span>
                  </th>
                  <th>
                    <span className="history-th-info">
                      Giờ đã xác nhận <Info size={14} aria-hidden="true" />
                    </span>
                  </th>
                  <th>Phản hồi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="history-activity-cell">
                        <Image src={item.image} width={64} height={44} alt={item.title} />
                        <strong>{item.title}</strong>
                      </div>
                    </td>
                    <td>
                      <div className="history-date-cell">
                        <CalendarDays size={16} aria-hidden="true" />
                        <div>
                          <span>{item.dateLabel}</span>
                          <small>{item.timeRange}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`history-result-pill${item.tab === "active" ? " is-active" : ""}`}>
                        <CheckCircle2 size={14} aria-hidden="true" />
                        {item.resultLabel}
                      </span>
                    </td>
                    <td className="history-hours-expected">{item.expectedHours} giờ</td>
                    <td>
                      <span className={`history-hours-pill${item.confirmedHours === null ? " is-pending" : ""}`}>
                        {item.confirmedHours !== null ? `${item.confirmedHours} giờ` : "Chờ xác nhận"}
                      </span>
                    </td>
                    <td>
                      {item.tab === "completed" ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                          {(item.confirmedHours ?? 0) > 0 && (
                            item.certificateId ? (
                              <>
                                <a
                                  className="button button-primary button-sm"
                                  href={certificateFileBffPath(item.certificateId)}
                                  download={certificateDownloadName(item.certificateId)}
                                >
                                  Tải phiếu PDF
                                </a>
                                <Link
                                  className="button button-secondary button-sm"
                                  href={`/xac-minh-chung-nhan?id=${item.certificateId}`}
                                >
                                  Xác minh Blockchain
                                </Link>
                              </>
                            ) : (
                              <span className="form-note" style={{ margin: 0 }}>
                                Chờ BTC cấp phiếu
                              </span>
                            )
                          )}
                          <Link className="button button-secondary button-sm" href={`/sinh-vien/phan-hoi?activity=${item.id}`}>
                            Gửi phản hồi
                          </Link>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="history-mobile-list">
            {filtered.map((item) => (
              <article key={item.id} className="history-mobile-card">
                <div className="history-mobile-top">
                  <Image src={item.image} width={56} height={56} alt={item.title} />
                  <div className="history-mobile-meta">
                    <h3>{item.title}</h3>
                    <p>
                      <CalendarDays size={13} aria-hidden="true" />
                      <span>
                        {item.dateLabel}
                        <br />
                        {item.timeRange}
                      </span>
                    </p>
                  </div>
                  <ChevronRight size={18} className="history-mobile-arrow" aria-hidden="true" />
                </div>
                <div className="history-mobile-bottom">
                  <span>
                    Giờ dự kiến: <strong>{item.expectedHours} giờ</strong>
                  </span>
                  <span className="history-mobile-sep" aria-hidden="true" />
                  <span>
                    Giờ đã xác nhận:{" "}
                    <strong className={item.confirmedHours !== null ? "is-confirmed" : ""}>
                      {item.confirmedHours !== null ? `${item.confirmedHours} giờ` : "Chờ"}
                    </strong>
                  </span>
                </div>
                {item.tab === "completed" && (
                  <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                    {(item.confirmedHours ?? 0) > 0 && (
                      item.certificateId ? (
                        <>
                          <a
                            className="button button-primary button-sm"
                            href={certificateFileBffPath(item.certificateId)}
                            download={certificateDownloadName(item.certificateId)}
                          >
                            Tải phiếu PDF
                          </a>
                          <Link
                            className="button button-secondary button-sm"
                            href={`/xac-minh-chung-nhan?id=${item.certificateId}`}
                          >
                            Xác minh Blockchain
                          </Link>
                        </>
                      ) : (
                        <span className="form-note" style={{ margin: 0 }}>
                          Chờ BTC cấp phiếu
                        </span>
                      )
                    )}
                    <Link className="button button-secondary button-sm" href={`/sinh-vien/phan-hoi?activity=${item.id}`}>
                      Gửi phản hồi
                    </Link>
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
