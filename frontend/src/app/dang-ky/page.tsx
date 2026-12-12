import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Eye, GraduationCap, Info, Lock, Mail, User } from "lucide-react";
import { RegisterForm } from "@/components/auth-forms";
import { Brand } from "@/components/brand";
import { getSession, isApiMode } from "@/lib/server/session";

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export default async function Register() {
  const user = await getSession();
  const api = isApiMode();

  return (
    <main className="auth-shell">
      <div className="auth-card auth-card-register">
        <section className="auth-visual" aria-label="Giới thiệu cộng đồng tình nguyện">
          <Brand />
          <div className="auth-visual-copy">
            <h2>Tạo tài khoản sinh viên</h2>
            <p>Tham gia mạng lưới tình nguyện, đóng góp cho cộng đồng và tích lũy trải nghiệm ý nghĩa.</p>
            <span className="auth-accent-bar" aria-hidden="true" />
          </div>
          <div className="auth-visual-photo">
            <svg className="auth-photo-curve" viewBox="0 0 480 48" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 0 H480 V24 C360 52 140 8 0 38 Z" fill="#eef6eb" />
            </svg>
            <Image
              src="/volunteer/chu-nhat-xanh.jpg"
              alt="Các tình nguyện viên tham gia hoạt động vì môi trường"
              width={1200}
              height={800}
              priority
              sizes="(max-width: 767px) 100vw, 48vw"
            />
          </div>
        </section>

        <section className="auth-panel" aria-labelledby="register-heading">
          <div className="auth-mobile-brand">
            <Brand />
          </div>

          <div className="auth-panel-head">
            <h1 id="register-heading">Đăng ký sinh viên</h1>
            <TitleSparkle />
          </div>
          <p className="auth-panel-sub auth-mobile-sub">Tham gia mạng lưới tình nguyện và đóng góp cho cộng đồng.</p>

          {user && (
            <div className="auth-session-banner" role="status">
              <p>
                Đang đăng nhập với vai trò <strong>{user.role === "student" ? "Sinh viên" : "Ban tổ chức"}</strong> ({user.fullName}).
              </p>
              <div className="auth-session-actions">
                {user.role === "student" ? (
                  <>
                    <Link className="button button-primary button-sm" href="/">
                      Về trang chủ <span aria-hidden="true">→</span>
                    </Link>
                    <Link className="button button-secondary button-sm" href="/sinh-vien/hoat-dong">
                      Khám phá hoạt động
                    </Link>
                  </>
                ) : (
                  <Link className="button button-primary button-sm" href="/ban-to-chuc/tong-quan">
                    Tiếp tục vào cổng BTC <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            </div>
          )}

          {api ? (
            <RegisterForm />
          ) : (
            <fieldset disabled className="auth-fields">
              <legend className="sr-only">Biểu mẫu đăng ký xem trước, không tạo tài khoản thật</legend>

              <div className="auth-field">
                <label htmlFor="full-name">Họ và tên</label>
                <div className="auth-input-wrap">
                  <User size={16} aria-hidden="true" />
                  <input id="full-name" type="text" autoComplete="name" placeholder="Nguyễn Minh Hiếu" />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="student-code">Mã sinh viên</label>
                <div className="auth-input-wrap">
                  <GraduationCap size={16} aria-hidden="true" />
                  <input id="student-code" type="text" placeholder="SV23001245" />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="register-email">Email</label>
                <div className="auth-input-wrap">
                  <Mail size={16} aria-hidden="true" />
                  <input id="register-email" type="email" autoComplete="email" placeholder="minhhieu@dthu.edu.vn" />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="register-password">Mật khẩu</label>
                <div className="auth-input-wrap">
                  <Lock size={16} aria-hidden="true" />
                  <input id="register-password" type="password" autoComplete="new-password" placeholder="••••••••••" />
                  <Eye size={16} className="auth-input-end" aria-hidden="true" />
                </div>
              </div>

              <div className="auth-role-info">
                <Info size={16} aria-hidden="true" />
                <span>Tài khoản Ban tổ chức được cấp riêng bởi nhà trường/đơn vị.</span>
              </div>

              <button className="button button-primary full-width auth-submit-btn" type="button" disabled>
                Đăng ký tài khoản
              </button>
            </fieldset>
          )}

          <p className="auth-switch">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Đã có tài khoản?</span> <Link href="/dang-nhap">Đăng nhập</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
