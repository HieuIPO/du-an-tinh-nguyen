"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { navigationFor } from "@/lib/navigation";
import type { Role } from "@/lib/foundation";

export function NavLinks({ role }: { role: Role }) {
  const pathname = usePathname();
  return <>{navigationFor(role).map(item => {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return <Link key={item.href} href={item.href} className={`nav-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
      <span className="nav-dot" aria-hidden="true" />{item.label}
    </Link>;
  })}</>;
}
