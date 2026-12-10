import type { ReactNode } from "react";
import type { SessionUser } from "@/types/domain";
import { signOut } from "@/app/actions";
import { isDemoMode } from "@/lib/server/session";
import { Brand } from "./brand";
import { NavLinks } from "./nav-links";

export function PortalShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const roleName = user.role === "student" ? "Sinh viên" : "Ban tổ chức";
  return <>
    <a href="#noi-dung" className="skip-link">Đến nội dung chính</a>
    <header className="topbar"><Brand /><div className="account"><span><strong>{user.fullName}</strong><small>{roleName}</small></span><form action={signOut}><button className="button button-text">{isDemoMode() ? "Thoát bản mẫu" : "Đăng xuất"}</button></form></div></header>
    <div className="portal-grid">
      <aside className="sidebar"><p className="nav-caption">KHÔNG GIAN {roleName.toLocaleUpperCase("vi-VN")}</p><nav aria-label="Điều hướng chính"><NavLinks role={user.role} /></nav><p className="sidebar-note">Nhóm 2<br />Công nghệ Web &amp;<br />Quản lý dự án phần mềm</p></aside>
      <div className="portal-main"><details className="mobile-menu"><summary>Menu {roleName}</summary><nav aria-label="Điều hướng trên điện thoại"><NavLinks role={user.role} /></nav></details>
        {isDemoMode() && <div className="preview-banner"><span className="pill">Dữ liệu mẫu</span> Bản xem trước giao diện. Các thao tác ghi dữ liệu đang tắt.</div>}
        <main id="noi-dung" className="main-content">{children}</main>
        <footer className="app-footer">Hoạt động sinh viên, bản khởi tạo của Nhóm 2.</footer>
      </div>
    </div>
  </>;
}
