import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  Clock3,
  Eye,
  Flag,
  MoreVertical,
  Plus,
  UsersRound,
} from "lucide-react";
import { listActivities } from "@/lib/server/activities";
import { isApiMode, requireRole } from "@/lib/server/session";
import { dateLabel, timeLabel } from "@/lib/ui-format";

const mockKpiCards = [
  { value: "12", label: "Hoạt động", sub: "Đang tổ chức", Icon: CalendarDays, tone: "green" },
  { value: "568", label: "Sinh viên tham gia", sub: "Tổng số đã duyệt", Icon: UsersRound, tone: "green" },
  { value: "2.766", label: "Giờ đóng góp", sub: "Đã được xác nhận", Icon: Clock3, tone: "green" },
  { value: "12", label: "Đăng ký chờ duyệt", sub: "Cần xử lý", Icon: UsersRound, tone: "amber" },
  { value: "3", label: "Hoạt động cần chốt", sub: "Hoàn tất kết quả", Icon: Flag, tone: "green" },
] as const;

const upcomingPriority = [
  {
    id: "chu-nhat-xanh",
    title: "Chủ nhật xanh – Vì môi trường xanh",
    date: "CN, 14/12/2026 • 07:00",
    image: "/volunteer/chu-nhat-xanh.jpg",
    href: "/ban-to-chuc/hoat-dong/chu-nhat-xanh/chinh-sua",
  },
  {
    id: "tiep-suc",
    title: "Tiếp sức mùa thi 2027",
    date: "Thứ 2, 21/12/2026 • 06:30",
    image: "/volunteer/tiep-suc-mua-thi.jpg",
    href: "/ban-to-chuc/hoat-dong/tiep-suc/chinh-sua",
  },
];

const pendingPriority = [
  { id: "chu-nhat-xanh", title: "Chủ nhật xanh – Vì môi trường xanh", badge: "8 chờ duyệt" },
  { id: "hien-mau", title: "Ngày hội hiến máu nhân đạo", badge: "3 chờ duyệt" },
  { id: "tiep-suc", title: "Tiếp sức mùa thi 2027", badge: "1 chờ duyệt" },
];

const finalizePriority = [
  { id: "trong-cay", title: "Trồng cây vì một Việt Nam xanh", date: "Đã diễn ra: 28/11/2026" },
  { id: "don-ve-sinh", title: "Dọn vệ sinh khuôn viên trường", date: "Đã diễn ra: 30/11/2026" },
  { id: "ho-tro-cong-dong", title: "Hỗ trợ cộng đồng địa phương", date: "Đã diễn ra: 06/12/2026" },
];

const mockOrgActivities = [
  {
    index: 1,
    id: "chu-nhat-xanh",
    title: "Chủ nhật xanh – Vì môi trường xanh",
    image: "/volunteer/chu-nhat-xanh.jpg",
    date: "14/12/2026",
    time: "07:00 – 11:30",
    approved: 72,
    capacity: 100,
    statusLabel: "Sắp diễn ra",
    statusTone: "upcoming",
    href: "/ban-to-chuc/hoat-dong/chu-nhat-xanh/chinh-sua",
  },
  {
    index: 2,
    id: "hien-mau",
    title: "Ngày hội hiến máu nhân đạo",
    image: "/volunteer/hien-mau.jpg",
    date: "17/12/2026",
    time: "07:30 – 11:30",
    approved: 156,
    capacity: 200,
    statusLabel: "Đang tuyển",
    statusTone: "recruiting",
    href: "/ban-to-chuc/hoat-dong/hien-mau/chinh-sua",
  },
  {
    index: 3,
    id: "tiep-suc",
    title: "Tiếp sức mùa thi 2027",
    image: "/volunteer/tiep-suc-mua-thi.jpg",
    date: "21/12/2026",
    time: "06:30 – 16:30",
    approved: 98,
    capacity: 150,
    statusLabel: "Đang tuyển",
    statusTone: "recruiting",
    href: "/ban-to-chuc/hoat-dong/tiep-suc/chinh-sua",
  },
  {
    index: 4,
    id: "trong-cay",
    title: "Trồng cây vì một Việt Nam xanh",
    image: "/volunteer/banner.jpg",
    date: "28/11/2026",
    time: "07:00 – 11:00",
    approved: 120,
    capacity: 120,
    statusLabel: "Đã kết thúc",
    statusTone: "ended",
    href: "/ban-to-chuc/hoat-dong/trong-cay/chinh-sua",
  },
  {
    index: 5,
    id: "ho-tro-cong-dong",
    title: "Hỗ trợ cộng đồng địa phương",
    image: "/volunteer/chu-nhat-xanh.jpg",
    date: "06/12/2026",
    time: "08:00 – 16:00",
    approved: 60,
    capacity: 80,
    statusLabel: "Chờ chốt kết quả",
    statusTone: "pending",
    href: "/ban-to-chuc/hoat-dong",
  },
] as const;

export default async function Overview() {
  await requireRole("organizer");
  const api = isApiMode();
  const result = api ? await listActivities("organizer", { page: 1, pageSize: 10 }) : null;

  const kpiCards = api && result
    ? [
        { value: String(result.totalCount), label: "Hoạt động", sub: "Thuộc đơn vị", Icon: CalendarDays, tone: "green" as const },
        { value: String(result.items.reduce((s, a) => s + a.approvedCount, 0)), label: "Sinh viên tham gia", sub: "Tổng số đã duyệt", Icon: UsersRound, tone: "green" as const },
        { value: String(result.items.reduce((s, a) => s + a.expectedHours, 0)), label: "Giờ dự kiến", sub: "Tổng giờ hoạt động", Icon: Clock3, tone: "green" as const },
        { value: String(result.items.filter((a) => a.status === "open").length), label: "Đang mở đăng ký", sub: "Cần theo dõi", Icon: UsersRound, tone: "amber" as const },
        { value: String(result.items.filter((a) => a.status === "closed").length), label: "Hoạt động cần chốt", sub: "Hoàn tất kết quả", Icon: Flag, tone: "green" as const },
      ]
    : mockKpiCards;

  const orgActivities = api && result
    ? result.items.map((a, idx) => ({
        index: idx + 1,
        id: a.id,
        title: a.title,
        image: "/volunteer/banner.jpg",
        date: dateLabel(a.startsAt),
        time: `${timeLabel(a.startsAt)} – ${timeLabel(a.endsAt)}`,
        approved: a.approvedCount,
        capacity: a.capacity,
        statusLabel: a.status === "open" ? "Đang tuyển" : a.status === "completed" ? "Đã kết thúc" : a.status === "closed" ? "Chờ chốt kết quả" : "Bản nháp",
        statusTone: a.status === "open" ? "recruiting" : a.status === "completed" ? "ended" : "pending",
        href: `/ban-to-chuc/hoat-dong/${a.id}/chinh-sua`,
      }))
    : mockOrgActivities;

  return (
    <div className="overview-page">
      <div className="org-page-head">
        <div>
          <h1>Tổng quan công việc</h1>
          <p>Quản lý hoạt động tình nguyện và theo dõi các công việc chính của đơn vị.</p>
        </div>
        <Link className="button button-primary" href="/ban-to-chuc/hoat-dong/tao-moi">
          <Plus size={18} aria-hidden="true" />
          Tạo hoạt động
        </Link>
      </div>

      <section className="org-kpi-grid" aria-label="Số liệu tổng quan">
        {kpiCards.map((card) => {
          const Icon = card.Icon;
          return (
            <article key={card.label} className={`org-kpi-card${card.tone === "amber" ? " is-amber" : ""}`}>
              <span className="org-kpi-icon" aria-hidden="true">
                <Icon size={22} />
              </span>
              <div className="org-kpi-body">
                <strong>{card.value}</strong>
                <span>{card.label}</span>
                <small>{card.sub}</small>
              </div>
            </article>
          );
        })}
      </section>

      <h2 className="org-section-title">Công việc ưu tiên</h2>
      <div className="org-priority-grid">
        <section className="org-priority-card">
          <div className="org-priority-head">
            <h3>
              <CalendarDays size={18} aria-hidden="true" />
              Hoạt động sắp diễn ra <span>({upcomingPriority.length})</span>
            </h3>
            <Link href="/ban-to-chuc/hoat-dong" aria-label="Xem hoạt động sắp diễn ra">
              <ChevronRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="org-priority-list">
            {upcomingPriority.map((item) => (
              <Link key={item.id} href={item.href} className="org-priority-row is-media">
                <Image src={item.image} width={76} height={48} alt={item.title} />
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    <CalendarDays size={12} aria-hidden="true" />
                    {item.date}
                  </small>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="org-priority-card">
          <div className="org-priority-head is-amber">
            <h3>
              <UsersRound size={18} aria-hidden="true" />
              Đăng ký đang chờ duyệt <span>(12)</span>
            </h3>
            <Link href="/ban-to-chuc/dang-ky" aria-label="Xem đăng ký chờ duyệt">
              <ChevronRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="org-priority-list">
            {pendingPriority.map((item) => (
              <Link key={item.id} href="/ban-to-chuc/dang-ky" className="org-priority-row">
                <strong>{item.title}</strong>
                <span className="org-peach-pill">{item.badge}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="org-priority-card">
          <div className="org-priority-head">
            <h3>
              <CircleCheck size={18} aria-hidden="true" />
              Cần chốt kết quả <span>({finalizePriority.length})</span>
            </h3>
            <Link href="/ban-to-chuc/diem-danh" aria-label="Xem hoạt động cần chốt kết quả">
              <ChevronRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="org-priority-list">
            {finalizePriority.map((item) => (
              <Link key={item.id} href="/ban-to-chuc/diem-danh" className="org-priority-row">
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    <CalendarDays size={12} aria-hidden="true" />
                    {item.date}
                  </small>
                </div>
                <span className="org-peach-pill">Chưa chốt</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="org-table-head">
        <h2>Danh sách hoạt động đang tổ chức</h2>
        <Link className="text-link" href="/ban-to-chuc/hoat-dong">
          Xem tất cả <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>

      <section className="org-table-card" aria-label="Danh sách hoạt động đang tổ chức">
        <div className="org-table-scroll">
          <table className="org-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Tên hoạt động</th>
                <th>Ngày tổ chức</th>
                <th>Đã duyệt / Sức chứa</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {orgActivities.map((row) => (
                <tr key={row.id}>
                  <td className="org-col-idx">{row.index}</td>
                  <td>
                    <div className="org-activity-cell">
                      <Image src={row.image} width={64} height={42} alt={row.title} />
                      <strong>{row.title}</strong>
                    </div>
                  </td>
                  <td>
                    <div className="org-date-cell">
                      <CalendarDays size={15} aria-hidden="true" />
                      <div>
                        <span>{row.date}</span>
                        <small>{row.time}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="org-cap-cell">
                      <UsersRound size={15} aria-hidden="true" />
                      <strong>{row.approved}</strong> / {row.capacity}
                    </span>
                  </td>
                  <td>
                    <span className={`org-status-pill is-${row.statusTone}`}>{row.statusLabel}</span>
                  </td>
                  <td>
                    <div className="org-action-cell">
                      <Link href={row.href} className="org-view-link">
                        <Eye size={15} aria-hidden="true" />
                        Xem chi tiết
                      </Link>
                      <MoreVertical size={15} className="org-more-icon" aria-hidden="true" />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
