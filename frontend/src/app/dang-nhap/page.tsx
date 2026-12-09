import Link from "next/link";
import { connection } from "next/server";
import { enterDemo } from "@/app/actions";
import { isApiMode, isDemoMode } from "@/lib/server/session";
import { Brand } from "@/components/brand";
import { LoginForm } from "@/components/auth-forms";

export default async function Login({ searchParams }: { searchParams: Promise<{ signedout?: string }> }) {
  await connection();
  const signedOutLocally = (await searchParams).signedout === "local";
  const demo = isDemoMode();
  const api = isApiMode();
  return <main className="auth-page"><section className="auth-story"><Brand /><div><p className="eyebrow">TÌNH NGUYỆN SINH VIÊN</p><h2>Cùng tham gia.<br />Cùng tạo thay đổi.</h2><p>Mỗi hoạt động là một cơ hội gặp gỡ, đóng góp và mang điều tốt đẹp đến cộng đồng.</p></div><p className="auth-credit">Một dự án của Nhóm 2</p></section>
    <section className="auth-form"><span className="pill">{api ? "Cổng tình nguyện" : "Bản khởi tạo giao diện"}</span><h1>Chào mừng trở lại</h1><p className="muted">Không gian dành cho Sinh viên và Ban tổ chức.</p>
      {signedOutLocally && <p role="status" className="notice">Đã xóa phiên trên trình duyệt. Không thể xác nhận token đã được thu hồi ở máy chủ; nếu dùng thiết bị chung, vui lòng liên hệ quản trị viên.</p>}
      {api ? <LoginForm /> : <p className="form-note">Chế độ API chưa bật. Không nhập tài khoản hoặc mật khẩu thật vào bản xem dữ liệu mẫu.</p>}
      {demo ? <div className="demo-picker"><h2>Xem giao diện với dữ liệu mẫu</h2><p>Chọn không gian để duyệt các trang đã chuẩn bị.</p><form action={enterDemo}><button className="button button-primary" name="role" value="student">Xem giao diện Sinh viên</button><button className="button button-secondary" name="role" value="organizer">Xem giao diện Ban tổ chức</button></form></div> : !api && <p className="notice">Bản xem dữ liệu mẫu chỉ được mở trong môi trường phát triển. Xem README để tiếp tục cấu hình xác thực backend.</p>}
      <p className="auth-link">Chưa có tài khoản? <Link href="/dang-ky">{api ? "Đăng ký sinh viên" : "Xem biểu mẫu đăng ký"}</Link></p>
    </section></main>;
}
