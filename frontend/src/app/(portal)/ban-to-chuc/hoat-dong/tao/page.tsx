import Link from "next/link";
import { ActivityManagementForm } from "@/components/activity-management-form";
import { isDemoMode, requireRole } from "@/lib/server/session";

export default async function CreateActivity() {
  await requireRole("organizer");
  return <><div className="page-heading"><p className="eyebrow">BAN TỔ CHỨC</p><h1>Tạo hoạt động</h1><Link href="/ban-to-chuc/hoat-dong">← Về danh sách</Link></div>{isDemoMode() ? <section className="panel empty-state">Bản mẫu không lưu thay đổi.</section> : <ActivityManagementForm />}</>;
}
