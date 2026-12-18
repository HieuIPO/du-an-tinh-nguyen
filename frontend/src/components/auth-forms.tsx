"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import { changePassword, forgotPassword, login, renewSession, type ForgotPasswordResult, type FormResult } from "@/app/actions";

const initial: FormResult = { error: "" };
const initialForgot: ForgotPasswordResult = { error: "", success: "" };

function Submit({ children, fullWidth = true }: { children: React.ReactNode; fullWidth?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={`button button-primary${fullWidth ? " full-width auth-submit-btn" : ""}`}
      type="submit"
      disabled={pending}
    >
      {pending ? "Đang xử lý…" : children}
    </button>
  );
}

export function LoginForm() {
  const [result, action] = useActionState(login, initial);
  const [showPassword, setShowPassword] = useState(false);
  return (
    <form action={action} className="auth-fields">
      <div className="auth-field">
        <label htmlFor="identifier">Mã sinh viên hoặc Email</label>
        <div className="auth-input-wrap">
          <User size={16} aria-hidden="true" />
          <input
            id="identifier"
            name="identifier"
            type="text"
            required
            maxLength={254}
            placeholder="VD: 22110001 hoặc btc.dtn@uni.edu.vn"
            autoComplete="username"
          />
        </div>
      </div>

      <div className="auth-field">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <label htmlFor="password">Mật khẩu</label>
          <Link href="/quen-mat-khau" style={{ fontSize: "0.875rem", color: "#2d7a3a", fontWeight: 500 }}>
            Quên mật khẩu?
          </Link>
        </div>
        <div className="auth-input-wrap">
          <Lock size={16} aria-hidden="true" />
          <input id="password" name="password" type={showPassword ? "text" : "password"} required placeholder="Nhập mật khẩu" autoComplete="current-password" />
          <button
            type="button"
            className="auth-eye-btn"
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {result.error && (
        <p className="notice" role="alert">
          {result.error}
        </p>
      )}

      <Submit>Đăng nhập</Submit>
    </form>
  );
}

export function ChangePasswordForm() {
  const [result, action] = useActionState(changePassword, initial);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  return (
    <form action={action} className="auth-fields">
      <div className="auth-field">
        <label htmlFor="current-password">Mật khẩu hiện tại (hoặc mật khẩu tạm)</label>
        <div className="auth-input-wrap">
          <Lock size={16} aria-hidden="true" />
          <input
            id="current-password"
            name="currentPassword"
            type={showCurrent ? "text" : "password"}
            required
            placeholder="Nhập mật khẩu hiện tại"
            autoComplete="current-password"
          />
          <button
            type="button"
            className="auth-eye-btn"
            aria-label={showCurrent ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={showCurrent}
            onClick={() => setShowCurrent((prev) => !prev)}
          >
            {showCurrent ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor="new-password">Mật khẩu mới</label>
        <div className="auth-input-wrap">
          <Lock size={16} aria-hidden="true" />
          <input
            id="new-password"
            name="newPassword"
            type={showNext ? "text" : "password"}
            required
            minLength={8}
            maxLength={128}
            placeholder="Ít nhất 8 ký tự"
            autoComplete="new-password"
          />
          <button
            type="button"
            className="auth-eye-btn"
            aria-label={showNext ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={showNext}
            onClick={() => setShowNext((prev) => !prev)}
          >
            {showNext ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor="confirm-password">Xác nhận mật khẩu mới</label>
        <div className="auth-input-wrap">
          <Lock size={16} aria-hidden="true" />
          <input
            id="confirm-password"
            name="confirmPassword"
            type={showNext ? "text" : "password"}
            required
            minLength={8}
            maxLength={128}
            placeholder="Nhập lại mật khẩu mới"
            autoComplete="new-password"
          />
        </div>
      </div>

      {result.error && (
        <p className="notice" role="alert">
          {result.error}
        </p>
      )}

      <Submit>Cập nhật mật khẩu</Submit>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [result, action] = useActionState(forgotPassword, initialForgot);
  return (
    <form action={action} className="auth-fields">
      <div className="auth-field">
        <label htmlFor="forgot-identifier">Mã sinh viên hoặc Email</label>
        <div className="auth-input-wrap">
          <User size={16} aria-hidden="true" />
          <input
            id="forgot-identifier"
            name="identifier"
            type="text"
            required
            maxLength={254}
            placeholder="VD: 22110001 hoặc email@uni.edu.vn"
            autoComplete="username"
          />
        </div>
      </div>

      {result.error && (
        <p className="notice" role="alert">
          {result.error}
        </p>
      )}
      {result.success && (
        <p className="auth-role-info" role="status">
          {result.success}
        </p>
      )}

      <Submit>Gửi mật khẩu tạm qua email</Submit>
    </form>
  );
}

export function RenewSessionForm() {
  const [result, action] = useActionState(renewSession, initial);
  return (
    <form action={action}>
      {result.error && (
        <p className="notice" role="alert">
          {result.error}
        </p>
      )}
      <Submit fullWidth={false}>Gia hạn phiên đăng nhập</Submit>
    </form>
  );
}
