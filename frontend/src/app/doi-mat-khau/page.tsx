import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { signOut } from "@/app/actions";
import { ChangePasswordForm } from "@/components/auth-forms";
import { Brand } from "@/components/brand";
import { homeForRole } from "@/lib/foundation";
import { isApiMode, requireAuthenticatedSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const user = await requireAuthenticatedSession();
  const api = isApiMode();

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <section className="auth-visual" aria-label="Bảo mật tài khoản">
          <Brand />
          <div className="auth-visual-copy">
            <h2>Đổi mật khẩu</h2>
            <p>Thiết lập mật khẩu cá nhân an toàn để bảo vệ tài khoản và dữ liệu hoạt động tình nguyện của bạn.</p>
            <span className="auth-accent-bar" aria-hidden="true" />
          </div>
          <div className="auth-visual-photo">
            <svg className="auth-photo-curve" viewBox="0 0 480 48" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 0 H480 V24 C360 52 140 8 0 38 Z" fill="#eef6eb" />
            </svg>
            <Image
              src="/volunteer/banner.jpg"
              alt="Sinh viên cùng tham gia hoạt động tình nguyện"
              width={1200}
              height={800}
              priority
              sizes="(max-width: 767px) 100vw, 48vw"
            />
          </div>
        </section>

        <section className="auth-panel" aria-labelledby="change-password-heading">
          <div className="auth-panel-head">
            <h1 id="change-password-heading">Đổi mật khẩu</h1>
          </div>
          <p className="auth-panel-sub">
            Tài khoản: <strong>{user.fullName}</strong>
          </p>

          {user.mustChangePassword && (
            <div className="auth-role-info" role="status">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>
                Đây là lần đăng nhập đầu tiên hoặc mật khẩu vừa được cấp lại. Bạn cần đổi mật khẩu mới trước khi sử dụng hệ thống.
              </span>
            </div>
          )}

          {api ? (
            <ChangePasswordForm />
          ) : (
            <p className="notice">Chế độ xem trước không hỗ trợ đổi mật khẩu.</p>
          )}

          <div className="auth-switch" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
            {!user.mustChangePassword ? (
              <Link href={homeForRole(user.role)} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                <ArrowLeft size={14} aria-hidden="true" />
                Quay lại cổng thông tin
              </Link>
            ) : (
              <span />
            )}
            <form action={signOut}>
              <button type="submit" className="button button-secondary button-sm">
                Đăng xuất
              </button>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
