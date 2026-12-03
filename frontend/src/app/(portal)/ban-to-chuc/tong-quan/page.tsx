import Link from "next/link";
import { activities, demoUsers } from "@/data/mock";
import { ActivityTable } from "@/components/activity";

export default function Overview() {
  const own = activities.filter(a => a.organizationName === demoUsers.organizer.organizationName);
  return <><div className="page-heading"><p className="eyebrow">BAN TỔ CHỨC</p><h1>Cùng tổ chức những hoạt động ý nghĩa</h1><p>{demoUsers.organizer.organizationName}</p></div><section className="welcome-panel"><div><h2>Một nơi để theo dõi trọn hành trình</h2><p>Từ mở đăng ký đến xác nhận tham gia, chốt giờ và nhận góp ý.</p></div><Link className="button button-primary" href="/ban-to-chuc/hoat-dong">Quản lý hoạt động</Link></section><section className="panel"><div className="section-heading"><h2>Hoạt động của đơn vị</h2><span className="pill">Dữ liệu minh họa</span></div><ActivityTable items={own} /></section></>;
}
