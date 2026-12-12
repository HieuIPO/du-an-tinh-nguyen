"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigationFor } from "@/lib/navigation";
import { navIcons } from "./ui";
import type { Role } from "@/lib/foundation";

export function NavLinks({ role, primaryOnly = false }: { role: Role; primaryOnly?: boolean }) {
  const pathname = usePathname();
  const entries =
    role === "student"
      ? [
          { href: "/", label: "Trang chủ", exact: true },
          ...(primaryOnly
            ? navigationFor(role)
                .filter(item => ["Khám phá hoạt động", "Hoạt động của tôi", "Lịch sử & số giờ"].includes(item.label))
                .map(item => ({
                  href: item.href,
                  label: item.label === "Khám phá hoạt động" ? "Khám phá" : item.label,
                  exact: false,
                }))
            : navigationFor(role).map(item => ({ ...item, exact: false }))),
        ]
      : navigationFor(role).map(item => ({ ...item, exact: false }));

  return <>{entries.map(item => {
    const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = navIcons[item.label];
    const displayLabel = role === "organizer" && item.label === "Báo cáo & Excel" ? "Báo cáo" : item.label;
    const badge = role === "organizer" && item.label === "Duyệt đăng ký" ? 12 : null;
    return <Link key={item.href} href={item.href} className={`nav-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
      {Icon && <Icon size={primaryOnly && role === "student" ? 16 : 19} strokeWidth={1.85} aria-hidden="true" />}
      <span>{displayLabel}</span>
      {badge !== null && <span className="nav-badge">{badge}</span>}
    </Link>;
  })}</>;
}
