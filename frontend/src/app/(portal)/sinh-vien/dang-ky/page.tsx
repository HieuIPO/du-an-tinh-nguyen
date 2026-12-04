import Link from "next/link";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { RegistrationDecision } from "@/components/registration-controls";
import type { Registration } from "@/types/domain";

const labels: Record<Registration["status"], string> = { pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Bị từ chối", cancelled: "Đã hủy" };
export default async function MyRegistrations() {
  await requireRole("student");
  const items = isDemoMode() ? [] : await fetchBackendJson<Registration[]>("/api/v1/me/registrations", (await getAccessToken()) ?? "");
  return <><div className="page-heading"><p className="eyebrow">HOẠT ĐỘNG CỦA TÔI</p><h1>Đăng ký tham gia</h1><p>Theo dõi kết quả duyệt và quản lý đơn của bạn.</p></div>
    {items.length ? <div className="item-stack">{items.map(item => <article className="panel" key={item.id}><h2>{item.activityTitle}</h2><p>Trạng thái: <strong>{labels[item.status] ?? item.status}</strong></p>{item.decisionReason && <p>Lý do: {item.decisionReason}</p>}{(item.status === "pending" || item.status === "approved") && <RegistrationDecision registrationId={item.id} status="cancelled" label="Hủy đăng ký" />}{item.status === "cancelled" && <Link href={`/sinh-vien/hoat-dong/${item.activityId}`}>Xem hoạt động để đăng ký lại</Link>}</article>)}</div>
      : <section className="panel empty-state"><h2>Chưa có đăng ký</h2><p>{isDemoMode() ? "Bản mẫu không lưu dữ liệu đăng ký." : "Tìm hoạt động phù hợp để bắt đầu."}</p><Link href="/sinh-vien/hoat-dong" className="button button-secondary">Khám phá hoạt động</Link></section>}
  </>;
}
