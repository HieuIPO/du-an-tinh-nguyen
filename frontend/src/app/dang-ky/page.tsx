import Link from "next/link";
import { connection } from "next/server";
import { Brand } from "@/components/brand";
import { RegisterForm } from "@/components/auth-forms";
import { isApiMode } from "@/lib/server/session";

export default async function Register() {
  await connection();
  const api = isApiMode();
  return <main className="register-page"><Brand /><section className="panel register-panel"><p className="eyebrow">TÀI KHOẢN SINH VIÊN</p><h1>Bắt đầu hành trình của bạn</h1>
    {api ? <RegisterForm /> : <p className="muted">Biểu mẫu chỉ hoạt động khi backend đã được cấu hình. Không nhập dữ liệu thật vào bản xem trước.</p>}
    <p className="form-note">Tài khoản công khai chỉ nhận quyền Sinh viên. Ban tổ chức được cấp tài khoản riêng.</p><Link className="text-link" href="/dang-nhap">← Về đăng nhập</Link></section></main>;
}
