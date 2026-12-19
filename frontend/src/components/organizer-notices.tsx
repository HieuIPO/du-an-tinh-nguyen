import Link from "next/link";
import { Bell, ArrowLeft } from "lucide-react";

export function OrganizerNotices() {
  return <div className="orgn-page">
    <div className="orgn-head"><div><p className="orgn-eyebrow">BAN TỔ CHỨC</p><div className="orgn-title-row"><Link href="/ban-to-chuc/tong-quan" className="orgn-mobile-back" aria-label="Quay lại Tổng quan"><ArrowLeft size={20} /></Link><h1>Thông báo</h1></div><span className="orgn-accent-bar" aria-hidden="true" /></div></div>
    <section className="panel" style={{ padding: "28px 24px" }} aria-label="Trạng thái thông báo">
      <Bell size={25} aria-hidden="true" />
      <h2>Chưa kết nối dữ liệu thông báo</h2>
      <p>Chức năng gửi và lịch sử thông báo chưa được kết nối dữ liệu. Không thể gửi thông báo từ trang này.</p>
      <Link href="/ban-to-chuc/hoat-dong" className="text-link">Xem hoạt động của đơn vị</Link>
    </section>
  </div>;
}
