import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bell, ChevronDown, KeyRound, Landmark, LogOut, UserRound } from "lucide-react";
import type { SessionUser } from "@/types/domain";
import { signOut } from "@/app/actions";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isApiMode } from "@/lib/server/session";
import { Brand } from "./brand";
import { NavLinks } from "./nav-links";
import { MobileNav } from "./mobile-nav";

async function loadUnreadCount(student: boolean, api: boolean): Promise<number> {
  if (!student || !api) return 0;
  try {
    const token = await getAccessToken();
    if (!token) return 0;
    const res = await fetchBackendJson<{ unreadCount?: unknown }>("/api/v1/me/notifications/unread-count", token);
    return typeof res?.unreadCount === "number" && res.unreadCount > 0 ? res.unreadCount : 0;
  } catch {
    return 0;
  }
}

export async function PortalShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const student = user.role === "student";
  const api = isApiMode();
  const prefix = student ? "/sinh-vien" : "/ban-to-chuc";
  const signOutLabel = api ? "Đăng xuất" : "Thoát bản mẫu";
  const unreadCount = await loadUnreadCount(student, api);
  return <>
    <a href="#noi-dung" className="skip-link">Đến nội dung chính</a>
    <div className={`portal ${student ? "portal-student" : "portal-organizer"}`}>
      {!student && (
        <aside className="organizer-sidebar">
          <Brand />
          <nav aria-label="Điều hướng Ban tổ chức"><NavLinks role="organizer" /></nav>
          <div className="sidebar-art" aria-hidden="true">
            <Image src="/volunteer/sidebar-art.png" width={256} height={340} alt="" priority />
          </div>
        </aside>
      )}
      <div className="portal-right">
        <header className="topbar">
          {student ? (
            <div className="topbar-inner">
              <MobileNav role={user.role} />
              <Brand />
              <nav className="student-nav" aria-label="Điều hướng Sinh viên"><NavLinks role="student" primaryOnly /></nav>
              <div className="account-actions">
                <Link className="icon-action" href={`${prefix}/thong-bao`} aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo"}><Bell size={21} />{unreadCount > 0 && <span className="notification-dot" />}</Link>
                <details className="account-menu"><summary aria-label={`Mở menu tài khoản của ${user.fullName}`}><span className="avatar"><UserRound size={19} /></span><span className="account-name"><strong>{user.fullName}</strong><small>Sinh viên</small></span><ChevronDown className="account-chevron" size={15} aria-hidden="true" /></summary><div className="account-dropdown"><Link href="/sinh-vien/ho-so"><UserRound size={17} />Hồ sơ</Link><Link href={`${prefix}/thong-bao`}><Bell size={17} />Thông báo</Link>{api && <Link href="/doi-mat-khau"><KeyRound size={17} />Đổi mật khẩu</Link>}<form action={signOut}><button type="submit"><LogOut size={17} />{signOutLabel}</button></form></div></details>
              </div>
            </div>
          ) : (
            <>
              <MobileNav role={user.role} />
              <div className="organization-name">
                <span className="org-header-icon" aria-hidden="true"><Landmark size={17} /></span>
                <span>{user.organizationName}</span>
              </div>
              <div className="account-actions">
                <Link className="icon-action" href={`${prefix}/thong-bao`} aria-label="Thông báo"><Bell size={21} /></Link>
                <details className="account-menu"><summary aria-label={`Mở menu tài khoản của ${user.fullName}`}><span className="avatar"><UserRound size={19} /></span><span className="account-name"><strong>{user.fullName}</strong><small>Ban tổ chức</small></span><ChevronDown className="account-chevron" size={15} aria-hidden="true" /></summary><div className="account-dropdown"><Link href={`${prefix}/thong-bao`}><Bell size={17} />Thông báo</Link>{api && <Link href="/doi-mat-khau"><KeyRound size={17} />Đổi mật khẩu</Link>}<form action={signOut}><button type="submit"><LogOut size={17} />{signOutLabel}</button></form></div></details>
              </div>
            </>
          )}
        </header>
        <main id="noi-dung" className="main-content">{children}</main>
        {student && <footer className="app-footer">© 2026 Tình nguyện sinh viên · Đoàn Trường Đại học Đồng Tháp</footer>}
      </div>
    </div>
  </>;
}
