import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { Brand } from "@/components/brand";
import { RenewSessionForm } from "@/components/auth-forms";
import { signOut } from "@/app/actions";
import { isApiMode, REFRESH_COOKIE } from "@/lib/server/session";

export default async function RenewSessionPage() {
  await connection();
  if (!isApiMode()) redirect("/dang-nhap");
  const hasRefreshToken = (await cookies()).has(REFRESH_COOKIE);
  return <main className="register-page"><Brand /><section className="panel register-panel">
    <p className="eyebrow">PHIÊN ĐĂNG NHẬP</p><h1>Gia hạn phiên</h1>
    <p className="muted">Phiên truy cập đã hết hạn. Chọn gia hạn để tiếp tục an toàn, hoặc đăng nhập lại.</p>
    {hasRefreshToken && <RenewSessionForm />}
    <form action={signOut}><button className="button button-secondary" type="submit">Đăng xuất và xóa phiên trên trình duyệt</button></form>
    {!hasRefreshToken && <Link className="text-link" href="/dang-nhap">Đăng nhập lại</Link>}
  </section></main>;
}
