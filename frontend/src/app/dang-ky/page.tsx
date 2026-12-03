import Link from "next/link";
import { Brand } from "@/components/brand";

export default function Register() {
  return <main className="register-page"><Brand /><section className="panel register-panel"><p className="eyebrow">TÀI KHOẢN SINH VIÊN</p><h1>Bắt đầu hành trình của bạn</h1><p className="muted">Khung biểu mẫu đăng ký. Chức năng tạo tài khoản sẽ được nối với API.</p><fieldset disabled className="login-fields"><legend className="sr-only">Biểu mẫu xem trước, không tạo tài khoản thật</legend>{[{ id: "full-name", label: "Họ và tên", type: "text" }, { id: "student-code", label: "Mã sinh viên", type: "text" }, { id: "register-email", label: "Email", type: "email" }, { id: "register-password", label: "Mật khẩu", type: "password" }].map(f => <div key={f.id}><label htmlFor={f.id}>{f.label}</label><input id={f.id} type={f.type} /></div>)}<button className="button button-primary" disabled>Tạo tài khoản sinh viên</button></fieldset><p className="form-note">Tài khoản công khai chỉ nhận quyền Sinh viên. Ban tổ chức được cấp tài khoản riêng.</p><Link className="text-link" href="/dang-nhap">← Về đăng nhập / xem bản mẫu</Link></section></main>;
}
