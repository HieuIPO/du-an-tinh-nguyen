import Link from "next/link";
import { enterDemo } from "@/app/actions";
import { isDemoMode } from "@/lib/server/session";
import { Brand } from "@/components/brand";

export default function Login() {
  const demo = isDemoMode();
  return <main className="auth-page"><section className="auth-story"><Brand /><div><p className="eyebrow">TÌNH NGUYỆN SINH VIÊN</p><h2>Cùng tham gia.<br />Cùng tạo thay đổi.</h2><p>Mỗi hoạt động là một cơ hội gặp gỡ, đóng góp và mang điều tốt đẹp đến cộng đồng.</p></div><p className="auth-credit">Một dự án của Nhóm 2</p></section>
    <section className="auth-form"><span className="pill">Bản khởi tạo giao diện</span><h1>Chào mừng trở lại</h1><p className="muted">Không gian dành cho Sinh viên và Ban tổ chức.</p>
      <fieldset disabled className="login-fields"><legend className="sr-only">Mẫu biểu đăng nhập, chưa kết nối xác thực thật</legend><label htmlFor="email">Email</label><input id="email" type="email" placeholder="ban@example.test" autoComplete="username" /><label htmlFor="password">Mật khẩu</label><input id="password" type="password" placeholder="Nhập mật khẩu" autoComplete="current-password" /><button className="button button-primary" disabled>Đăng nhập</button></fieldset>
      <p className="form-note">Biểu mẫu xác thực thật sẽ được nối với backend. Không nhập tài khoản hoặc mật khẩu thật vào bản mẫu.</p>
      {demo ? <div className="demo-picker"><h2>Xem giao diện với dữ liệu mẫu</h2><p>Chọn không gian để duyệt các trang đã chuẩn bị.</p><form action={enterDemo}><button className="button button-primary" name="role" value="student">Xem giao diện Sinh viên</button><button className="button button-secondary" name="role" value="organizer">Xem giao diện Ban tổ chức</button></form></div> : <p className="notice">Bản xem dữ liệu mẫu chỉ được mở trong môi trường phát triển. Xem README để tiếp tục cấu hình xác thực backend.</p>}
      <p className="auth-link">Chưa có tài khoản? <Link href="/dang-ky">Xem biểu mẫu đăng ký</Link></p>
    </section></main>;
}
