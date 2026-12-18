import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ForgotPasswordForm } from "@/components/auth-forms";
import { Brand } from "@/components/brand";
import { isApiMode } from "@/lib/server/session";

export default function ForgotPasswordPage() {
  const api = isApiMode();

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <section className="auth-visual" aria-label="Khôi phục mật khẩu">
          <Brand />
          <div className="auth-visual-copy">
            <h2>Quên mật khẩu?</h2>
            <p>Nhập mã số sinh viên hoặc email đã đăng ký để nhận mật khẩu tạm mới qua email.</p>
            <span className="auth-accent-bar" aria-hidden="true" />
          </div>
          <div className="auth-visual-photo">
            <svg className="auth-photo-curve" viewBox="0 0 480 48" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 0 H480 V24 C360 52 140 8 0 38 Z" fill="#eef6eb" />
            </svg>
            <Image
              src="/volunteer/chu-nhat-xanh.jpg"
              alt="Sinh viên tham gia hoạt động tình nguyện"
              width={1200}
              height={800}
              priority
              sizes="(max-width: 767px) 100vw, 48vw"
            />
          </div>
        </section>

        <section className="auth-panel" aria-labelledby="forgot-heading">
          <div className="auth-panel-head">
            <h1 id="forgot-heading">Cấp lại mật khẩu</h1>
          </div>
          <p className="auth-panel-sub">
            Hệ thống sẽ gửi một mật khẩu tạm mới đến email đã đăng ký của bạn. Sau khi đăng nhập, bạn sẽ được yêu cầu đổi lại mật khẩu.
          </p>

          {api ? (
            <ForgotPasswordForm />
          ) : (
            <p className="notice">Chế độ xem trước không hỗ trợ gửi email khôi phục mật khẩu.</p>
          )}

          <p className="auth-switch">
            <Link href="/dang-nhap" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
              <ArrowLeft size={14} aria-hidden="true" />
              Quay lại đăng nhập
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
