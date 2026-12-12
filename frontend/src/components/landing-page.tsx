import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  Clock3,
  Compass,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  LayoutDashboard,
  Leaf,
  ListChecks,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Phone,
  ScanQrCode,
  ShieldCheck,
  UserPlus,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { Activity, SessionUser } from "@/types/domain";
import { leaveDemo } from "@/app/actions";
import { dateLabel, participationPercent, timeLabel } from "@/lib/ui-format";
import { Brand } from "./brand";

const STATS = [
  { icon: CalendarCheck, value: "1.250+", label: "Hoạt động đã tổ chức" },
  { icon: Clock3, value: "96.500+", label: "Giờ tình nguyện" },
  { icon: UsersRound, value: "28.000+", label: "Sinh viên tham gia" },
  { icon: Landmark, value: "60+", label: "Đơn vị đồng hành" },
];

const STEPS = [
  {
    icon: UserRound,
    title: "1. Cập nhật hồ sơ",
    description: "Kiểm tra thông tin sinh viên, lớp và khoa trong mục Hồ sơ cá nhân.",
  },
  {
    icon: CalendarCheck,
    title: "2. Chọn hoạt động",
    description: "Khám phá các hoạt động phù hợp với thời gian và sở thích của bạn.",
  },
  {
    icon: Leaf,
    title: "3. Tham gia & tích lũy số giờ",
    description: "Tham gia hoạt động, được xác nhận và tích lũy số giờ tình nguyện.",
  },
];

const BENEFITS = [
  {
    icon: UsersRound,
    title: "Góp phần vì cộng đồng",
    description: "Chung tay giải quyết các vấn đề xã hội, lan tỏa những giá trị tốt đẹp.",
  },
  {
    icon: ChartNoAxesColumn,
    title: "Phát triển kỹ năng",
    description: "Rèn luyện kỹ năng giao tiếp, làm việc nhóm và tổ chức hoạt động.",
  },
  {
    icon: ShieldCheck,
    title: "Rèn luyện tính kỷ luật, trách nhiệm",
    description: "Chủ động, nghiêm túc và có trách nhiệm hơn trong học tập và cuộc sống.",
  },
  {
    icon: Clock3,
    title: "Tích lũy số giờ tình nguyện",
    description: "Được ghi nhận, xác nhận minh bạch để phục vụ các hoạt động học tập và rèn luyện tại trường.",
  },
];

const FAQS = [
  {
    question: "Tôi có thể hủy đăng ký hoạt động sau khi đã gửi không?",
    answer:
      "Bạn có thể theo dõi trạng thái trong mục “Hoạt động của tôi” và liên hệ Ban tổ chức trước hạn chót đăng ký của hoạt động nếu cần thay đổi lịch tham gia.",
  },
  {
    question: "Tất cả hoạt động trên nền tảng có được tính giờ tình nguyện không?",
    answer:
      "Có. Mọi hoạt động do Đoàn Thanh niên – Hội Sinh viên và các đơn vị đồng hành công bố đều ghi rõ số giờ dự kiến và được cộng sau khi hoàn thành.",
  },
  {
    question: "Quét mã QR khi tham gia hoạt động được thực hiện như thế nào?",
    answer:
      "Khi có mặt tại điểm tổ chức, bạn mở mục Điểm danh QR trong tài khoản sinh viên để quét mã do Ban tổ chức cung cấp và ghi nhận tham gia.",
  },
  {
    question: "Số giờ tình nguyện được xác nhận sau bao lâu?",
    answer:
      "Sau khi hoạt động kết thúc và Ban tổ chức chốt danh sách điểm danh, số giờ tình nguyện sẽ được cập nhật vào hồ sơ trong vòng 24–48 giờ.",
  },
];

function GreenSparkle() {
  return (
    <svg className="landing-sparkle" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 10L8 5M7 13L15 9M9 17L16 15" stroke="#278534" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function LandingActivityCard({ activity, href }: { activity: Activity; href: string }) {
  const asset =
    activity.id === "hien-mau"
      ? "hien-mau.jpg"
      : activity.id === "tiep-suc"
        ? "tiep-suc-mua-thi.jpg"
        : "chu-nhat-xanh.jpg";

  const categoryMeta =
    activity.category === "Sức khỏe"
      ? { label: "Sức khỏe cộng đồng", cls: "is-health", Icon: HeartPulse }
      : activity.category === "Giáo dục"
        ? { label: "Giáo dục", cls: "is-education", Icon: GraduationCap }
        : { label: activity.category, cls: "is-environment", Icon: Leaf };

  const CategoryIcon = categoryMeta.Icon;

  return (
    <article className="landing-activity-card">
      <div className="landing-card-photo-wrap">
        <div className="landing-card-photo">
          <Image
            src={`/volunteer/${asset}`}
            width={840}
            height={344}
            sizes="(max-width: 767px) 100vw, (max-width: 1023px) 45vw, 380px"
            alt={`Ảnh minh họa hoạt động ${activity.title}`}
          />
        </div>
        <div className="landing-card-labels">
          <span className={`landing-cat-pill ${categoryMeta.cls}`}>
            <CategoryIcon size={14} aria-hidden="true" />
            {categoryMeta.label}
          </span>
          <span className="landing-status-pill">
            {activity.status === "open" ? "Đang mở đăng ký" : activity.status === "closed" ? "Đã đóng đăng ký" : "Đã kết thúc"}
          </span>
        </div>
      </div>

      <div className="landing-card-body">
        <h3>
          <Link href={href}>{activity.title}</Link>
        </h3>
        <p className="landing-card-desc">{activity.description}</p>

        <div className="landing-card-meta">
          <span>
            <CalendarDays size={16} aria-hidden="true" />
            {dateLabel(activity.startsAt)} · {timeLabel(activity.startsAt)} – {timeLabel(activity.endsAt)}
          </span>
          <span>
            <MapPin size={16} aria-hidden="true" />
            {activity.location}
          </span>
          <span>
            <Clock3 size={16} aria-hidden="true" />
            Dự kiến: {activity.expectedHours} giờ tình nguyện
          </span>
        </div>

        <div className="landing-card-capacity">
          <span>
            <UsersRound size={16} aria-hidden="true" />
            <strong>{activity.approvedCount} / {activity.capacity} sinh viên</strong>
          </span>
          <progress
            value={participationPercent(activity.approvedCount, activity.capacity)}
            max={100}
            aria-label={`${activity.approvedCount} trên ${activity.capacity} sinh viên`}
          />
        </div>

        <Link className="button button-primary landing-card-cta" href={href}>
          Xem chi tiết <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function LandingPage({ activities, user }: { activities: Activity[]; user: SessionUser | null }) {
  const isStudent = user?.role === "student";
  const isOrganizer = user?.role === "organizer";
  const prefix = isOrganizer ? "/ban-to-chuc" : "/sinh-vien";
  const greetingName = user ? (user.fullName.split(" ").at(-1) ?? user.fullName) : null;

  return (
    <div id="top" className="landing-page">
      <a className="skip-link" href="#main-content">Bỏ qua tới nội dung chính</a>

      <header className="landing-header">
        <div className={`landing-container landing-header-inner${user ? " is-authenticated" : ""}`}>
          <Brand />

          {isStudent ? (
            <nav className="landing-nav" aria-label="Điều hướng Sinh viên">
              <Link className="landing-nav-link active" href="/" aria-current="page">
                <Home size={16} aria-hidden="true" />
                Trang chủ
              </Link>
              <Link className="landing-nav-link" href="/sinh-vien/hoat-dong">
                <Compass size={16} aria-hidden="true" />
                Khám phá
              </Link>
              <Link className="landing-nav-link" href="/sinh-vien/dang-ky">
                <CalendarDays size={16} aria-hidden="true" />
                Hoạt động của tôi
              </Link>
              <Link className="landing-nav-link" href="/sinh-vien/lich-su">
                <Clock3 size={16} aria-hidden="true" />
                Lịch sử &amp; số giờ
              </Link>
            </nav>
          ) : isOrganizer ? (
            <nav className="landing-nav" aria-label="Điều hướng Ban tổ chức">
              <Link className="landing-nav-link active" href="/" aria-current="page">
                <Home size={16} aria-hidden="true" />
                Trang chủ
              </Link>
              <Link className="landing-nav-link" href="/ban-to-chuc/tong-quan">
                <LayoutDashboard size={16} aria-hidden="true" />
                Tổng quan
              </Link>
              <Link className="landing-nav-link" href="/ban-to-chuc/hoat-dong">
                <CalendarDays size={16} aria-hidden="true" />
                Quản lý hoạt động
              </Link>
              <Link className="landing-nav-link" href="/ban-to-chuc/dang-ky">
                <ListChecks size={16} aria-hidden="true" />
                Duyệt đăng ký
              </Link>
            </nav>
          ) : (
            <nav className="landing-nav" aria-label="Điều hướng trang chủ">
              <a className="landing-nav-link active" href="#top">
                <Home size={16} aria-hidden="true" />
                Trang chủ
              </a>
              <a className="landing-nav-link" href="#hoat-dong">
                <CalendarDays size={16} aria-hidden="true" />
                Hoạt động
              </a>
              <a className="landing-nav-link" href="#cach-tham-gia">
                <Leaf size={16} aria-hidden="true" />
                Cách tham gia
              </a>
              <a className="landing-nav-link" href="#loi-ich">
                <ChartNoAxesColumn size={16} aria-hidden="true" />
                Lợi ích
              </a>
              <a className="landing-nav-link" href="#faq">
                <CircleHelp size={16} aria-hidden="true" />
                Câu hỏi thường gặp
              </a>
            </nav>
          )}

          {user ? (
            <div className="account-actions">
              <Link className="icon-action" href={`${prefix}/thong-bao`} aria-label="Thông báo">
                <Bell size={21} />
                <span className="notification-dot" />
              </Link>
              <details className="account-menu">
                <summary aria-label={`Mở menu tài khoản của ${user.fullName}`}>
                  <span className="avatar"><UserRound size={19} /></span>
                  <span className="account-name">
                    <strong>{user.fullName}</strong>
                    <small>{isStudent ? "Sinh viên" : "Ban tổ chức"}</small>
                  </span>
                  <ChevronDown className="account-chevron" size={15} aria-hidden="true" />
                </summary>
                <div className="account-dropdown">
                  {isStudent ? (
                    <Link href="/sinh-vien/ho-so"><UserRound size={17} />Hồ sơ</Link>
                  ) : (
                    <Link href="/ban-to-chuc/tong-quan"><LayoutDashboard size={17} />Tổng quan BTC</Link>
                  )}
                  <Link href={`${prefix}/thong-bao`}><Bell size={17} />Thông báo</Link>
                  <form action={leaveDemo}>
                    <button type="submit"><LogOut size={17} />Thoát bản mẫu</button>
                  </form>
                </div>
              </details>
            </div>
          ) : (
            <div className="landing-header-actions">
              <Link className="button button-secondary landing-btn-sm" href="/dang-nhap">Đăng nhập</Link>
              <Link className="button button-primary landing-btn-sm" href="/dang-ky">Đăng ký sinh viên</Link>
            </div>
          )}

          <details className="landing-mobile-menu">
            <summary aria-label="Mở menu điều hướng">
              <Menu size={20} aria-hidden="true" />
            </summary>
            {isStudent ? (
              <div className="landing-mobile-drawer">
                <Link href="/"><Home size={16} aria-hidden="true" />Trang chủ</Link>
                <Link href="/sinh-vien/hoat-dong"><Compass size={16} aria-hidden="true" />Khám phá</Link>
                <Link href="/sinh-vien/dang-ky"><CalendarDays size={16} aria-hidden="true" />Hoạt động của tôi</Link>
                <Link href="/sinh-vien/diem-danh"><ScanQrCode size={16} aria-hidden="true" />Điểm danh QR</Link>
                <Link href="/sinh-vien/lich-su"><Clock3 size={16} aria-hidden="true" />Lịch sử &amp; số giờ</Link>
                <Link href="/sinh-vien/thong-bao"><Bell size={16} aria-hidden="true" />Thông báo</Link>
                <Link href="/sinh-vien/ho-so"><UserRound size={16} aria-hidden="true" />Hồ sơ</Link>
                <div className="landing-mobile-actions">
                  <form action={leaveDemo}>
                    <button className="button button-secondary full-width" type="submit">
                      <LogOut size={16} aria-hidden="true" />Thoát bản mẫu
                    </button>
                  </form>
                </div>
              </div>
            ) : isOrganizer ? (
              <div className="landing-mobile-drawer">
                <Link href="/"><Home size={16} aria-hidden="true" />Trang chủ</Link>
                <Link href="/ban-to-chuc/tong-quan"><LayoutDashboard size={16} aria-hidden="true" />Tổng quan</Link>
                <Link href="/ban-to-chuc/hoat-dong"><CalendarDays size={16} aria-hidden="true" />Quản lý hoạt động</Link>
                <Link href="/ban-to-chuc/dang-ky"><ListChecks size={16} aria-hidden="true" />Duyệt đăng ký</Link>
                <Link href="/ban-to-chuc/thong-bao"><Bell size={16} aria-hidden="true" />Thông báo</Link>
                <div className="landing-mobile-actions">
                  <form action={leaveDemo}>
                    <button className="button button-secondary full-width" type="submit">
                      <LogOut size={16} aria-hidden="true" />Thoát bản mẫu
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="landing-mobile-drawer">
                <a href="#top"><Home size={16} aria-hidden="true" />Trang chủ</a>
                <a href="#hoat-dong"><CalendarDays size={16} aria-hidden="true" />Hoạt động</a>
                <a href="#cach-tham-gia"><Leaf size={16} aria-hidden="true" />Cách tham gia</a>
                <a href="#loi-ich"><ChartNoAxesColumn size={16} aria-hidden="true" />Lợi ích</a>
                <a href="#faq"><CircleHelp size={16} aria-hidden="true" />Câu hỏi thường gặp</a>
                <div className="landing-mobile-actions">
                  <Link className="button button-secondary full-width" href="/dang-nhap">Đăng nhập</Link>
                  <Link className="button button-primary full-width" href="/dang-ky">Đăng ký sinh viên</Link>
                </div>
              </div>
            )}
          </details>
        </div>
      </header>

      <main id="main-content">
        <section className="landing-hero">
          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy">
              <div className="landing-kicker">
                <svg width="24" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true">
                  <path d="M2 14L8 5M9 15L15 7M16 15L21 10" stroke="#f28c28" strokeWidth="2.1" strokeLinecap="round" />
                </svg>
                <span className="landing-kicker-text">
                  {greetingName ? `Chào ${greetingName}!` : "Tham gia ngay"}
                  <svg className="landing-kicker-line" viewBox="0 0 130 10" fill="none" aria-hidden="true">
                    <path d="M2 7C42 2 88 2 128 6" stroke="#f2a23a" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </span>
                <svg width="24" height="18" viewBox="0 0 24 18" fill="none" aria-hidden="true">
                  <path d="M3 9L9 4M5 14L14 7M10 16L19 11" stroke="#f28c28" strokeWidth="2.1" strokeLinecap="round" />
                </svg>
              </div>

              <h1>
                Các hoạt động
                <br />
                tình nguyện
                <br />
                dành cho{" "}
                <span className="landing-hero-underline">
                  sinh viên
                  <svg viewBox="0 0 180 12" fill="none" aria-hidden="true">
                    <path d="M3 8C56 2 124 2 177 7" stroke="#53a65e" strokeWidth="3.2" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>

              <p>
                Góp sức vì cộng đồng, rèn luyện kỹ năng và tích lũy số giờ tình nguyện ngay trong quá trình học tập tại trường.
              </p>

              <div className="landing-hero-cta">
                {isOrganizer ? (
                  <>
                    <Link className="button button-primary landing-cta-pill" href="/ban-to-chuc/tong-quan">
                      <LayoutDashboard size={17} aria-hidden="true" />
                      Vào trang Ban tổ chức
                    </Link>
                    <Link className="button button-secondary landing-btn-outline landing-cta-pill" href="/ban-to-chuc/hoat-dong">
                      <CalendarDays size={17} aria-hidden="true" />
                      Quản lý hoạt động
                    </Link>
                  </>
                ) : isStudent ? (
                  <>
                    <Link className="button button-primary landing-cta-pill" href="/sinh-vien/hoat-dong">
                      <Compass size={17} aria-hidden="true" />
                      Khám phá hoạt động
                    </Link>
                    <Link className="button button-secondary landing-btn-outline landing-cta-pill" href="/sinh-vien/dang-ky">
                      <CalendarDays size={17} aria-hidden="true" />
                      Hoạt động của tôi
                    </Link>
                  </>
                ) : (
                  <>
                    <Link className="button button-primary landing-cta-pill" href="/sinh-vien/hoat-dong">
                      <Compass size={17} aria-hidden="true" />
                      Khám phá hoạt động
                    </Link>
                    <Link className="button button-secondary landing-btn-outline landing-cta-pill" href="/dang-ky">
                      <UserPlus size={17} aria-hidden="true" />
                      Đăng ký sinh viên
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="landing-hero-collage">
              <svg
                className="landing-collage-svg"
                viewBox="0 0 880 416"
                role="img"
                aria-label="Hình ảnh hoạt động tình nguyện sinh viên"
              >
                <defs>
                  <filter id="hero-card-shadow" x="-6%" y="-6%" width="114%" height="118%">
                    <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#142238" floodOpacity="0.12" />
                  </filter>
                  <clipPath id="hero-clip-main">
                    <path d="M 600 16 C 350 4, 130 34, 28 268 C 12 304, 20 338, 56 352 C 192 398, 344 402, 474 376 C 488 373, 498 364, 503 350 L 616 38 C 621 24, 613 16, 600 16 Z" />
                  </clipPath>
                  <clipPath id="hero-clip-top">
                    <path d="M 644 40 C 718 26, 788 22, 840 24 C 856 25, 862 35, 857 49 L 814 166 C 810 176, 801 182, 789 184 L 584 214 C 570 216, 564 206, 569 192 L 628 52 C 632 44, 637 41, 644 40 Z" />
                  </clipPath>
                  <clipPath id="hero-clip-bottom">
                    <path d="M 578 232 L 792 200 C 804 198, 811 206, 806 218 L 774 306 C 762 338, 736 352, 700 358 C 626 368, 558 370, 522 366 C 510 364, 505 354, 510 340 L 562 244 C 566 236, 571 233, 578 232 Z" />
                  </clipPath>
                </defs>

                {/* Khung 1: Ảnh chính trồng cây (vòm cao sát lá, hiển thị rộng) */}
                <g filter="url(#hero-card-shadow)">
                  <g clipPath="url(#hero-clip-main)">
                    <image
                      href="/volunteer/banner.jpg"
                      x="-10"
                      y="10"
                      width="640"
                      height="390"
                      preserveAspectRatio="xMidYMid slice"
                    />
                  </g>
                  <path
                    d="M 600 16 C 350 4, 130 34, 28 268 C 12 304, 20 338, 56 352 C 192 398, 344 402, 474 376 C 488 373, 498 364, 503 350 L 616 38 C 621 24, 613 16, 600 16 Z"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="6"
                  />
                </g>

                {/* Khung 2: Ảnh trên-phải (hình bình hành nghiêng bo góc) */}
                <g filter="url(#hero-card-shadow)">
                  <g clipPath="url(#hero-clip-top)">
                    <image
                      href="/volunteer/chu-nhat-xanh.jpg"
                      x="560"
                      y="18"
                      width="308"
                      height="204"
                      preserveAspectRatio="xMidYMid slice"
                    />
                  </g>
                  <path
                    d="M 644 40 C 718 26, 788 22, 840 24 C 856 25, 862 35, 857 49 L 814 166 C 810 176, 801 182, 789 184 L 584 214 C 570 216, 564 206, 569 192 L 628 52 C 632 44, 637 41, 644 40 Z"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="6"
                  />
                </g>

                {/* Khung 3: Ảnh dưới-phải (nghiêng song song, bo góc mềm dưới-phải) */}
                <g filter="url(#hero-card-shadow)">
                  <g clipPath="url(#hero-clip-bottom)">
                    <image
                      href="/volunteer/tiep-suc-mua-thi.jpg"
                      x="504"
                      y="194"
                      width="314"
                      height="182"
                      preserveAspectRatio="xMidYMid slice"
                    />
                  </g>
                  <path
                    d="M 578 232 L 792 200 C 804 198, 811 206, 806 218 L 774 306 C 762 338, 736 352, 700 358 C 626 368, 558 370, 522 366 C 510 364, 505 354, 510 340 L 562 244 C 566 236, 571 233, 578 232 Z"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="6"
                  />
                </g>
              </svg>
            </div>
          </div>
        </section>

        <section className="landing-container landing-stats-wrap" aria-label="Thống kê nổi bật">
          <div className="landing-stats">
            {STATS.map((item) => {
              const Icon = item.icon;
              return (
                <div className="landing-stat-item" key={item.label}>
                  <Icon className="landing-stat-svg" size={30} strokeWidth={1.9} aria-hidden="true" />
                  <div>
                    <strong>{item.value}</strong>
                    <span>{item.label}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section id="hoat-dong" className="landing-section landing-container">
          <div className="landing-section-head">
            <h2>
              Hoạt động nổi bật
              <GreenSparkle />
            </h2>
            <Link className="text-link" href={isOrganizer ? "/ban-to-chuc/hoat-dong" : "/sinh-vien/hoat-dong"}>
              Xem tất cả hoạt động <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="activity-grid">
            {activities.map((activity) => (
              <LandingActivityCard
                key={activity.id}
                activity={activity}
                href={isOrganizer ? `/ban-to-chuc/hoat-dong/${activity.id}/chinh-sua` : `/sinh-vien/hoat-dong/${activity.id}`}
              />
            ))}
          </div>
        </section>

        <section id="cach-tham-gia" className="landing-section landing-container">
          <div className="landing-section-head">
            <h2>
              Cách tham gia
              <GreenSparkle />
            </h2>
          </div>
          <div className="landing-steps">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div className="landing-step-group" key={step.title}>
                  <article className="landing-step-card">
                    <span className="landing-step-icon" aria-hidden="true">
                      <Icon size={26} />
                    </span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </div>
                  </article>
                  {index < STEPS.length - 1 && (
                    <span className="landing-step-arrow" aria-hidden="true">
                      <ArrowRight size={22} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section id="loi-ich" className="landing-section landing-container">
          <div className="landing-section-head">
            <h2>
              Vì sao sinh viên nên tham gia?
              <GreenSparkle />
            </h2>
          </div>
          <div className="landing-benefits">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <article className="landing-benefit-card" key={benefit.title}>
                  <Icon className="landing-benefit-svg" size={28} strokeWidth={1.9} aria-hidden="true" />
                  <h3>{benefit.title}</h3>
                  <p>{benefit.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="landing-showcase-band">
          <div className="landing-container landing-showcase-inner">
            <div className="landing-showcase-copy">
              <h2>
                Trải nghiệm
                <span>Tình nguyện sinh viên</span>
              </h2>
              <p>
                Nền tảng giúp sinh viên dễ dàng khám phá, đăng ký, theo dõi hoạt động và quản lý số giờ tình nguyện mọi lúc, mọi nơi.
              </p>
            </div>

            <div className="landing-showcase-cards" aria-hidden="true">
              <div className="showcase-card showcase-card-1">
                <div className="showcase-card-title">
                  <CircleCheck size={14} />
                  <span>Khám phá hoạt động</span>
                </div>
                <div className="showcase-thumb">
                  <Image
                    src="/volunteer/chu-nhat-xanh.jpg"
                    alt=""
                    width={418}
                    height={172}
                    sizes="200px"
                  />
                </div>
                <strong>Chủ nhật xanh</strong>
                <div className="showcase-skeleton" />
                <div className="showcase-skeleton short" />
              </div>

              <div className="showcase-card showcase-card-2">
                <div className="showcase-card-title">
                  <CalendarDays size={14} />
                  <span>Hoạt động của tôi</span>
                </div>
                <div className="showcase-row">
                  <div className="showcase-row-left">
                    <Image src="/volunteer/chu-nhat-xanh.jpg" alt="" width={76} height={52} sizes="40px" />
                    <span>Chủ nhật xanh</span>
                  </div>
                  <span className="showcase-pill green">Đã duyệt</span>
                </div>
                <div className="showcase-row">
                  <div className="showcase-row-left">
                    <Image src="/volunteer/hien-mau.jpg" alt="" width={76} height={52} sizes="40px" />
                    <span>Ngày hội hiến máu</span>
                  </div>
                  <span className="showcase-pill amber">Chờ duyệt</span>
                </div>
              </div>

              <div className="showcase-card showcase-card-3">
                <div className="showcase-card-title">
                  <Clock3 size={14} />
                  <span>Lịch sử &amp; số giờ</span>
                </div>
                <small>Tổng số giờ tình nguyện</small>
                <div className="showcase-hours">
                  <strong>36 giờ</strong>
                  <div className="showcase-bars">
                    <span style={{ height: "35%" }} />
                    <span style={{ height: "55%" }} />
                    <span style={{ height: "75%" }} />
                    <span style={{ height: "100%" }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="landing-section landing-container">
          <div className="landing-section-head">
            <h2>Câu hỏi thường gặp</h2>
            <a className="text-link" href="#faq">
              Xem tất cả câu hỏi <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
          <div className="landing-faq-list">
            {FAQS.map((item) => (
              <details className="faq-item" key={item.question}>
                <summary>
                  <span>{item.question}</span>
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-grid">
          <div className="landing-footer-brand">
            <Brand />
            <p>
              Nền tảng kết nối sinh viên với các hoạt động tình nguyện ý nghĩa, góp phần xây dựng cộng đồng tốt đẹp hơn.
            </p>
          </div>

          <div className="landing-footer-col">
            <h3>Khám phá</h3>
            <ul>
              <li><a href="#top">Trang chủ</a></li>
              <li><a href="#hoat-dong">Hoạt động</a></li>
              <li><a href="#cach-tham-gia">Cách tham gia</a></li>
              <li><a href="#loi-ich">Lợi ích</a></li>
            </ul>
          </div>

          <div className="landing-footer-col">
            <h3>Hỗ trợ</h3>
            <ul>
              <li><a href="#faq">Câu hỏi thường gặp</a></li>
              {isStudent ? (
                <>
                  <li><Link href="/sinh-vien/dang-ky">Hoạt động của tôi</Link></li>
                  <li><Link href="/sinh-vien/ho-so">Hồ sơ cá nhân</Link></li>
                </>
              ) : isOrganizer ? (
                <>
                  <li><Link href="/ban-to-chuc/tong-quan">Tổng quan BTC</Link></li>
                  <li><Link href="/ban-to-chuc/hoat-dong">Quản lý hoạt động</Link></li>
                </>
              ) : (
                <>
                  <li><Link href="/dang-nhap">Đăng nhập</Link></li>
                  <li><Link href="/dang-ky">Đăng ký sinh viên</Link></li>
                </>
              )}
            </ul>
          </div>

          <div className="landing-footer-col">
            <h3>Liên hệ hỗ trợ sinh viên</h3>
            <ul className="landing-contact-list">
              <li><Mail size={15} aria-hidden="true" /><span>tinhnguyensv@dthu.edu.vn</span></li>
              <li><Phone size={15} aria-hidden="true" /><span>0277 3881 518 (giờ hành chính)</span></li>
              <li><MapPin size={15} aria-hidden="true" /><span>Đoàn Trường Đại học Đồng Tháp</span></li>
            </ul>
          </div>
        </div>

        <div className="landing-container landing-footer-bottom">
          © 2026 Tình nguyện sinh viên. Bản quyền thuộc về Đoàn Trường Đại học Đồng Tháp.
        </div>
        <svg className="landing-footer-wave-svg" viewBox="0 0 1440 44" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,38 C420,42 920,16 1440,4 L1440,44 L0,44 Z" fill="#d9eed3" />
        </svg>
      </footer>
    </div>
  );
}
