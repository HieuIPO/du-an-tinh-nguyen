import Link from "next/link";
import { Plus } from "lucide-react";
import { activities, demoUsers } from "@/data/mock";
import { ActivityTable } from "@/components/activity";

export default function Management() {
  const own = activities.filter(a => a.organizationName === demoUsers.organizer.organizationName);
  return <div className="management-page"><div className="page-heading heading-action"><div><h1>Quản lý hoạt động</h1><p>Danh sách hoạt động của {demoUsers.organizer.organizationName}.</p></div><Link className="button button-primary" href="/ban-to-chuc/hoat-dong/tao-moi"><Plus size={18} />Tạo hoạt động</Link></div><section className="panel table-panel"><div className="section-heading"><h2>Danh sách hoạt động</h2><span className="pill">{own.length} hoạt động mẫu</span></div><ActivityTable items={own} management /><p className="form-note">Tạo, sửa và đổi trạng thái sẽ hoạt động sau khi kết nối API. Các màn chỉnh sửa hiện chỉ là giao diện xem trước.</p></section></div>;
}
