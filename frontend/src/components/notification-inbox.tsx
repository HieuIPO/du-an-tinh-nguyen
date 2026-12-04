import Link from "next/link";
import { MarkAllNoticesRead, MarkNoticeRead } from "@/components/notification-controls";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import { notificationListPath } from "@/lib/notification-path";
import type { PagedResult } from "@/types/domain";
import type { Role } from "@/lib/foundation";

type Notice = { id: string; activityId: string | null; type: string; title: string; message: string; isRead: boolean; readAt: string | null; createdAt: string };

export async function NotificationInbox({ role, page }: { role: Role; page: number }) {
  await requireRole(role);
  const prefix = role === "student" ? "/sinh-vien" : "/ban-to-chuc";
  let result: PagedResult<Notice> = { items: [], page: 1, pageSize: 20, totalCount: 0 };
  let unreadCount = 0;
  let error = "";
  if (!isDemoMode()) {
    try {
      const token = (await getAccessToken()) ?? "";
      [result, { unreadCount }] = await Promise.all([
        fetchBackendJson<PagedResult<Notice>>(notificationListPath(page), token),
        fetchBackendJson<{ unreadCount: number }>("/api/v1/me/notifications/unread-count", token),
      ]);
    } catch { error = "Không thể tải thông báo. Vui lòng thử lại sau."; }
  }
  return <><div className="page-heading"><p className="eyebrow">HỘP THƯ</p><h1>Thông báo</h1><p>{isDemoMode() ? "Bản mẫu không lưu thông báo." : `${unreadCount} thông báo chưa đọc`}</p></div>
    <section className="panel"><div className="section-heading"><h2>Thông báo của bạn</h2>{unreadCount > 0 && <MarkAllNoticesRead />}</div>
      {error ? <p role="alert" className="notice">{error}</p> : result.items.length ? <div className="item-stack">{result.items.map(notice => <article className="registration-row" key={notice.id}><h3>{notice.title} {!notice.isRead && <span aria-label="Chưa đọc">●</span>}</h3><p>{notice.message}</p><p className="form-note">{new Date(notice.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>{!notice.isRead && <MarkNoticeRead id={notice.id} />}</article>)}</div> : <p className="empty-state">Chưa có thông báo nào.</p>}
      {!error && result.totalCount > result.pageSize && <nav aria-label="Phân trang thông báo" className="pagination">{page > 1 && <Link href={`${prefix}/thong-bao?page=${page - 1}`}>Trang trước</Link>}{page * result.pageSize < result.totalCount && <Link href={`${prefix}/thong-bao?page=${page + 1}`}>Trang sau</Link>}</nav>}
    </section></>;
}
