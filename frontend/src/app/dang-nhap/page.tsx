import Image from "next/image";
import Link from "next/link";
import { Eye, Lock, User } from "lucide-react";
import { enterDemo } from "@/app/actions";
import { LoginForm } from "@/components/auth-forms";
import { Brand } from "@/components/brand";
import { getSession, isApiMode, isDemoMode } from "@/lib/server/session";

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

type Query = Record<string, string | string[] | undefined>;

export default async function Login({ searchParams }: { searchParams: Promise<Query> }) {
  const demo = isDemoMode();
  const api = isApiMode();
  const user = await getSession();
  const params = await searchParams;
  const registered = params.registered === "1";
  const registerClosed = params.registerClosed === "1";
  const signedOutLocal = params.signedout === "local";

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <section className="auth-visual" aria-label="Giới thiệu hoạt động tình nguyện">
          <Brand />
          <div className="auth-visual-copy">
            <h2>
              Chào mừng trở lại! <span aria-hidden="true">👋</span>
            </h2>
            <p>Cùng tiếp tục khám phá và tham gia các hoạt động tình nguyện ý nghĩa tại trường.</p>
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

        <section className="auth-panel" aria-labelledby="login-heading">
          <div className="auth-panel-head">
            <h1 id="login-heading">Đăng nhập</h1>
            <TitleSparkle />
          </div>
          <p className="auth-panel-sub">Đăng nhập để quản lý hoạt động và theo dõi hành trình tình nguyện của bạn.</p>

          {registered && (
            <p className="auth-role-info" role="status">
              Đăng ký tài khoản thành công. Vui lòng đăng nhập để tiếp tục.
            </p>
          )}
          {registerClosed && (
            <p className="auth-role-info" role="status">
              Tài khoản sinh viên được Ban tổ chức tạo từ danh sách và gửi mật khẩu lần đầu qua email nhà trường.
            </p>
          )}
          {signedOutLocal && (
            <p className="notice" role="status">
              Đã đăng xuất trên trình duyệt này.
            </p>
          )}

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
            <LoginForm />
          ) : (
            <fieldset disabled className="auth-fields">
              <legend className="sr-only">Biểu mẫu đăng nhập xem trước, chưa kết nối xác thực</legend>

              <div className="auth-field">
                <label htmlFor="identifier">Mã sinh viên hoặc Email</label>
                <div className="auth-input-wrap">
                  <User size={16} aria-hidden="true" />
                  <input id="identifier" type="text" placeholder="VD: 22110001 hoặc btc.dtn@uni.edu.vn" autoComplete="username" />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="password">Mật khẩu</label>
                <div className="auth-input-wrap">
                  <Lock size={16} aria-hidden="true" />
                  <input id="password" type="password" placeholder="Nhập mật khẩu" autoComplete="current-password" />
                  <Eye size={16} className="auth-input-end" aria-hidden="true" />
                </div>
              </div>

              <button className="button button-primary full-width auth-submit-btn" type="button" disabled>
                Đăng nhập
              </button>
            </fieldset>
          )}

          <p className="auth-switch">
            Tài khoản sinh viên được Ban tổ chức cấp qua email nhà trường.
          </p>

          {demo ? (
            <div className="auth-demo-box">
              <h2>Khám phá giao diện mẫu</h2>
              <p>Chọn vai trò để xem hành trình tương ứng với dữ liệu minh họa.</p>
              <form action={enterDemo} className="auth-demo-actions">
                <button className="button button-secondary" name="role" value="student">
                  Xem với vai trò Sinh viên <span aria-hidden="true">→</span>
                </button>
                <button className="button button-secondary" name="role" value="organizer">
                  Xem với vai trò Ban tổ chức <span aria-hidden="true">→</span>
                </button>
              </form>
            </div>
          ) : !api ? (
            <p className="notice">
              Giao diện mẫu chỉ mở trong môi trường phát triển. Xem README để biết cách cấu hình xác thực backend.
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
