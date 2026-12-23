"use client"; // needs to know which page is open

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// A link in the top menu. The page you're on is shown in white. "wide" links are
// left out on phones, where the menu has no room. The footer has them too.
export function MenuLink({ href, children, wide = false }: { href: string; children: ReactNode; wide?: boolean }) {
  const here = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={here ? "page" : undefined}
      className={`transition-colors hover:text-foreground ${wide ? "hidden sm:inline" : ""} ${here ? "text-foreground" : "text-muted"}`}
    >
      {children}
    </Link>
  );
}
