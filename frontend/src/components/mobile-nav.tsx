"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import type { Role } from "@/lib/foundation";
import { NavLinks } from "./nav-links";

export function MobileNav({ role }: { role: Role }) {
  const details = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  useEffect(() => { if (details.current) details.current.open = false; }, [pathname]);
  return <details ref={details} className="mobile-menu"><summary aria-label="Mở điều hướng"><Menu size={23} /></summary><nav aria-label="Điều hướng trên điện thoại"><NavLinks role={role} /></nav></details>;
}
