"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Activity, Registration } from "@/types/domain";
import { RegistrationDecision } from "./registration-controls";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CircleCheck,
  Clock3,
  GraduationCap,
  HeartPulse,
  Hourglass,
  Landmark,
  Leaf,
  MapPin,
  ScanQrCode,
  UsersRound,
} from "lucide-react";
import { activities } from "@/data/mock";
import { ActivityImage, Status } from "./ui";
import { dateLabel, timeLabel } from "@/lib/ui-format";

const groups = [
  {
    id: "sap-dien-ra",
    title: "Sắp diễn ra",
    count: 2,
    description: "Các hoạt động đã được duyệt và đang chờ bạn tham gia.",
    activities: activities.slice(0, 2),
    tone: "success" as const,
    TabIcon: CalendarDays,
    HeadIcon: CalendarDays,
  },
  {
    id: "cho-duyet",
    title: "Chờ duyệt",
    count: 1,
    description: "Các hoạt động bạn đã đăng ký và đang chờ ban tổ chức xem xét.",
    activities: activities.slice(2, 3),
    tone: "warning" as const,
    TabIcon: Clock3,
    HeadIcon: Hourglass,
  },
  {
    id: "da-tham-gia",
    title: "Đã tham gia",
    count: 1,
    description: "Các hoạt động bạn đã hoàn thành và có kết quả xác nhận từ ban tổ chức.",
    activities: activities.slice(3, 4),
    tone: "success" as const,
    TabIcon: CircleCheck,
    HeadIcon: CircleCheck,
  },
];

function MyCategoryPill({ category }: { category: string }) {
  const meta =
    category === "Sức khỏe"
      ? { cls: "is-health", Icon: HeartPulse }
      : category === "Giáo dục"
        ? { cls: "is-education", Icon: GraduationCap }
        : { cls: "is-environment", Icon: Leaf };
  const Icon = meta.Icon;
  return (
    <span className={`category my-category ${meta.cls}`}>
      <Icon size={14} aria-hidden="true" />
      {category}
    </span>
  );
}

export function MyActivities({
  apiMode = false,
  apiRegistrations = [],
  coverByActivityId = {},
}: {
  apiMode?: boolean;
  apiRegistrations?: Registration[];
  coverByActivityId?: Record<string, string>;
}) {
  const [activeId, setActiveId] = useState<(typeof groups)[number]["id"]>("sap-dien-ra");

  const activeGroups = apiMode
    ? [
        {
          ...groups[0],
          count: apiRegistrations.filter((r) => r.status === "approved").length,
          activities: [] as Activity[],
          registrations: apiRegistrations.filter((r) => r.status === "approved"),
        },
        {
          ...groups[1],
          count: apiRegistrations.filter((r) => r.status === "pending").length,
          activities: [] as Activity[],
          registrations: apiRegistrations.filter((r) => r.status === "pending"),
        },
        {
          ...groups[2],
          title: "Đã hủy / Từ chối",
          description: "Các đăng ký đã hủy hoặc không được ban tổ chức duyệt.",
          count: apiRegistrations.filter((r) => r.status === "rejected" || r.status === "cancelled").length,
          activities: [] as Activity[],
          registrations: apiRegistrations.filter((r) => r.status === "rejected" || r.status === "cancelled"),
        },
      ]
    : groups.map((item) => ({ ...item, registrations: [] as Registration[] }));

  const g = activeGroups.find((item) => item.id === activeId) ?? activeGroups[0];
  const HeadIcon = g.HeadIcon;
  const isUpcoming = g.id === "sap-dien-ra";
  const isCompleted = g.id === "da-tham-gia";
  const isPending = g.id === "cho-duyet";

  return (
    <div className="my-page">
      <section className="personal-banner">
        <div>
          <h1>Hoạt động của tôi</h1>
          <p>Theo dõi, quản lý các hoạt động tình nguyện bạn đã đăng ký và tham gia.</p>
        </div>
        <div className="personal-banner-media">
          <Image src="/volunteer/banner.jpg" width={673} height={280} alt="Sinh viên cùng tham gia tình nguyện" priority />
          <svg className="personal-banner-swoosh" viewBox="0 0 220 124" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="my-banner-fade" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#144a27" />
                <stop offset="100%" stopColor="#1e6b34" stopOpacity="0.94" />
              </linearGradient>
            </defs>
            <path d="M0 0 H148 C96 34 78 86 112 124 H0 Z" fill="url(#my-banner-fade)" />
            <path d="M74 124 C56 76 74 28 128 0 H164 C112 30 98 78 122 124 Z" fill="#3fa355" fillOpacity="0.48" />
            <path d="M104 124 C92 86 106 44 152 14 C132 52 126 88 142 124 Z" fill="#62bd74" fillOpacity="0.34" />
          </svg>
        </div>
      </section>

      <div className="group-jump" role="tablist" aria-label="Nhóm hoạt động">
        {activeGroups.map((item) => {
          const Icon = item.TabIcon;
          const isActive = activeId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={isActive}
              aria-controls={`panel-${item.id}`}
              className={isActive ? "is-active" : undefined}
              onClick={() => setActiveId(item.id)}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.title} ({item.count})</span>
            </button>
          );
        })}
      </div>

      <section
        key={g.id}
        id={`panel-${g.id}`}
        role="tabpanel"
        aria-labelledby={`tab-${g.id}`}
        className="activity-group"
      >
            <div className="group-heading">
              <h2>
                <HeadIcon size={21} aria-hidden="true" />
                {g.title}
              </h2>
              <p>{g.description}</p>
            </div>

            <div className="my-list">
              {apiMode ? (
                g.registrations.length === 0 ? (
                  <div className="history-empty">
                    <p>Chưa có hoạt động nào trong nhóm này.</p>
                  </div>
                ) : (
                  g.registrations.map((reg) => {
                    const coverUrl = coverByActivityId[reg.activityId.toLowerCase()];
                    return (
                    <article key={reg.id} className={`my-row${isUpcoming ? " is-upcoming" : ""}`}>
                      <Image
                        src={coverUrl || "/volunteer/banner.jpg"}
                        unoptimized={Boolean(coverUrl)}
                        width={192}
                        height={114}
                        alt={reg.activityTitle}
                      />
                      <div className="my-row-main">
                        <MyCategoryPill category="Môi trường" />
                        <h3>
                          <Link href={`/sinh-vien/hoat-dong/${reg.activityId}`}>{reg.activityTitle}</Link>
                        </h3>
                        {reg.decisionReason && <p className="my-row-org">Ghi chú: {reg.decisionReason}</p>}
                      </div>
                      <div className="my-row-hours">
                        <span>
                          <Clock3 size={15} aria-hidden="true" />
                          Đăng ký: <strong>{dateLabel(reg.createdAt)}</strong>
                        </span>
                      </div>
                      <div className="my-row-actions">
                        <Status kind={g.tone}>
                          {isUpcoming ? "Đã duyệt" : isPending ? "Chờ duyệt" : reg.status === "cancelled" ? "Đã hủy" : "Từ chối"}
                        </Status>
                        {isUpcoming && (
                          <Link className="button button-primary full-width" href={`/sinh-vien/diem-danh?activity=${reg.activityId}`}>
                            <ScanQrCode size={16} aria-hidden="true" />
                            Điểm danh QR
                          </Link>
                        )}
                        {(isPending || (isUpcoming && reg.attendanceStatus === "unmarked" && !reg.checkedInAt && reg.recordedHours === null)) && (
                          <RegistrationDecision
                            registrationId={reg.id}
                            status="cancelled"
                            label="Hủy đăng ký"
                            requireReason={isUpcoming}
                          />
                        )}
                        <Link className="text-link" href={`/sinh-vien/hoat-dong/${reg.activityId}`}>
                          Xem chi tiết <ArrowRight size={15} aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                    );
                  })
                )
              ) : (
                g.activities.map((a) => (
                <article key={a.id} className={`my-row${isUpcoming ? " is-upcoming" : ""}`}>
                  <ActivityImage activity={a} sizes="(max-width: 767px) 90px, (max-width: 1023px) 120px, 192px" />

                  <div className="my-row-main">
                    <MyCategoryPill category={a.category} />
                    <h3>
                      <Link href={`/sinh-vien/hoat-dong/${a.id}`}>{a.title}</Link>
                    </h3>
                    <p className="my-row-org">
                      <Landmark size={14} aria-hidden="true" />
                      <span>{a.organizationName}</span>
                    </p>
                    <div className="my-row-datetime">
                      <span>
                        <CalendarDays size={14} aria-hidden="true" />
                        {dateLabel(a.startsAt)}
                      </span>
                      <span>
                        <Clock3 size={14} aria-hidden="true" />
                        {timeLabel(a.startsAt)} – {timeLabel(a.endsAt)}
                      </span>
                    </div>
                    <span className="my-row-loc">
                      <MapPin size={14} aria-hidden="true" />
                      {a.location}
                    </span>
                  </div>

                  <div className="my-row-hours">
                    <span>
                      <Clock3 size={15} aria-hidden="true" />
                      Giờ dự kiến: <strong>{a.expectedHours} giờ</strong>
                    </span>
                    <span className={isCompleted ? "is-confirmed" : ""}>
                      <Check size={15} aria-hidden="true" />
                      Giờ đã xác nhận: <strong>{isCompleted ? `${a.expectedHours} giờ` : "—"}</strong>
                    </span>
                    <span>
                      <UsersRound size={15} aria-hidden="true" />
                      {isPending ? (
                        <>Đã đăng ký: <strong>1 lần</strong></>
                      ) : (
                        <>Đã duyệt: <strong>{a.approvedCount}</strong> / {a.capacity}</>
                      )}
                    </span>
                  </div>

                  <div className="my-row-actions">
                    <Status kind={g.tone}>
                      {isUpcoming ? "Đã duyệt" : isCompleted ? "Đã hoàn thành" : g.title}
                    </Status>
                    {isUpcoming && (
                      <Link className="button button-primary full-width" href="/sinh-vien/diem-danh">
                        <ScanQrCode size={16} aria-hidden="true" />
                        Điểm danh QR
                      </Link>
                    )}
                    <Link className="text-link" href={`/sinh-vien/hoat-dong/${a.id}`}>
                      Xem chi tiết <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))
              )}
            </div>
          </section>
    </div>
  );
}
