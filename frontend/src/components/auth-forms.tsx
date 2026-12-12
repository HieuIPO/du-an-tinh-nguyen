"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Eye, GraduationCap, Info, Lock, Mail, User } from "lucide-react";
import { login, register, renewSession, type FormResult } from "@/app/actions";

const initial: FormResult = { error: "" };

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
  return (
    <form action={action} className="auth-fields">
      <div className="auth-field">
        <label htmlFor="email">Email</label>
        <div className="auth-input-wrap">
          <Mail size={16} aria-hidden="true" />
          <input id="email" name="email" type="email" required maxLength={254} placeholder="Nhập email của bạn" autoComplete="username" />
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor="password">Mật khẩu</label>
        <div className="auth-input-wrap">
          <Lock size={16} aria-hidden="true" />
          <input id="password" name="password" type="password" required placeholder="Nhập mật khẩu" autoComplete="current-password" />
          <Eye size={16} className="auth-input-end" aria-hidden="true" />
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

export function RegisterForm() {
  const [result, action] = useActionState(register, initial);
  return (
    <form action={action} className="auth-fields">
      <div className="auth-field">
        <label htmlFor="full-name">Họ và tên</label>
        <div className="auth-input-wrap">
          <User size={16} aria-hidden="true" />
          <input id="full-name" name="fullName" type="text" required maxLength={100} autoComplete="name" placeholder="Nguyễn Minh Hiếu" />
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor="student-code">Mã sinh viên</label>
        <div className="auth-input-wrap">
          <GraduationCap size={16} aria-hidden="true" />
          <input id="student-code" name="studentCode" type="text" required maxLength={40} placeholder="SV23001245" />
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor="register-email">Email</label>
        <div className="auth-input-wrap">
          <Mail size={16} aria-hidden="true" />
          <input id="register-email" name="email" type="email" required maxLength={254} autoComplete="email" placeholder="minhhieu@dthu.edu.vn" />
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor="register-password">Mật khẩu</label>
        <div className="auth-input-wrap">
          <Lock size={16} aria-hidden="true" />
          <input id="register-password" name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Ít nhất 8 ký tự" />
          <Eye size={16} className="auth-input-end" aria-hidden="true" />
        </div>
      </div>

      <div className="auth-role-info">
        <Info size={16} aria-hidden="true" />
        <span>Tài khoản Ban tổ chức được cấp riêng bởi nhà trường/đơn vị.</span>
      </div>

      {result.error && (
        <p className="notice" role="alert">
          {result.error}
        </p>
      )}

      <Submit>Đăng ký tài khoản</Submit>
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
