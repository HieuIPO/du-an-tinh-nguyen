import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Hoạt động sinh viên", template: "%s | Hoạt động sinh viên" },
  description: "Khung website quản lý và đăng ký hoạt động tình nguyện của Nhóm 2.",
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
