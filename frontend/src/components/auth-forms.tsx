"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { login, register, renewSession, type FormResult } from "@/app/actions";

const initial: FormResult = { error: "" };

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button className="button button-primary" disabled={pending}>{pending ? "Đang xử lý…" : children}</button>;
}

export function LoginForm() {
  const [result, action] = useActionState(login, initial);
  return <form action={action} className="login-fields">
    <label htmlFor="email">Email</label><input id="email" name="email" type="email" required maxLength={254} autoComplete="username" />
    <label htmlFor="password">Mật khẩu</label><input id="password" name="password" type="password" required autoComplete="current-password" />
    {result.error && <p className="notice" role="alert">{result.error}</p>}
    <Submit>Đăng nhập</Submit>
  </form>;
}

export function RegisterForm() {
  const [result, action] = useActionState(register, initial);
  return <form action={action} className="login-fields">
    <label htmlFor="full-name">Họ và tên</label><input id="full-name" name="fullName" required maxLength={100} autoComplete="name" />
    <label htmlFor="student-code">Mã sinh viên</label><input id="student-code" name="studentCode" required maxLength={40} />
    <label htmlFor="register-email">Email</label><input id="register-email" name="email" type="email" required maxLength={254} autoComplete="email" />
    <label htmlFor="register-password">Mật khẩu</label><input id="register-password" name="password" type="password" required minLength={8} autoComplete="new-password" />
    {result.error && <p className="notice" role="alert">{result.error}</p>}
    <Submit>Tạo tài khoản sinh viên</Submit>
  </form>;
}

export function RenewSessionForm() {
  const [result, action] = useActionState(renewSession, initial);
  return <form action={action}>
    {result.error && <p className="notice" role="alert">{result.error}</p>}
    <Submit>Gia hạn phiên đăng nhập</Submit>
  </form>;
}
