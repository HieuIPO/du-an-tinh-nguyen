import { activities, demoUsers } from "@/data/mock";
import { ActivityTable } from "@/components/activity";

export default function Management() {
  return <><div className="page-heading"><p className="eyebrow">TỔ CHỨC VÀ ĐIỀU PHỐI</p><h1>Quản lý hoạt động</h1><p>Danh sách mẫu của đơn vị, chuẩn bị cho luồng tạo và cập nhật hoạt động.</p></div><section className="panel"><div className="section-heading"><h2>Danh sách hoạt động</h2><button className="button button-primary" disabled>Tạo hoạt động</button></div><ActivityTable items={activities.filter(a => a.organizationName === demoUsers.organizer.organizationName)} /><p className="form-note panel-note">Thao tác tạo, sửa và đổi trạng thái sẽ được nối API ở bước triển khai chức năng.</p></section></>;
}
