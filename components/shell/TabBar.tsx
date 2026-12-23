"use client"; // knows which page is open

import { ArrowLeft, Ellipsis } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { PAGES, isHere } from "@/components/shell/pages";

// The menu at the bottom of the screen, on phones. Five tabs fit, so the pages
// people open least are under "More".

const TABS = ["/app", "/app/research", "/app/companies", "/app/history"];
const SHORT: Record<string, string> = { "/app": "Home", "/app/research": "Research" };

const tab = "flex min-h-14 w-full flex-col items-center justify-center gap-1 text-[11px] transition-colors";
const option = "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-surface-2";

export function TabBar() {
  const path = usePathname();
  const tabs = TABS.map((href) => PAGES.find((page) => page.href === href)!);
  const others = PAGES.filter((page) => !TABS.includes(page.href));
  const inMore = others.some((page) => isHere(page.href, path));
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-raise pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map(({ href, label, icon: Icon }) => {
          const here = isHere(href, path);
          return (
            <li key={href}>
              <Link href={href} aria-current={here ? "page" : undefined} className={`${tab} ${here ? "text-foreground" : "text-muted"}`}>
                <Icon aria-hidden="true" strokeWidth={1.75} className={`size-5 ${here ? "text-accent" : ""}`} />
                {SHORT[href] ?? label}
              </Link>
            </li>
          );
        })}
        <li>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger className={`${tab} ${inMore ? "text-foreground" : "text-muted"}`}>
              <Ellipsis aria-hidden="true" strokeWidth={1.75} className={`size-5 ${inMore ? "text-accent" : ""}`} />
              More
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                side="top"
                align="end"
                sideOffset={8}
                collisionPadding={12}
                className="z-40 w-52 rounded-xl border border-line-strong bg-surface p-1.5 shadow-2xl shadow-black"
              >
                {[...others, { href: "/", label: "Back to site", icon: ArrowLeft }].map(({ href, label, icon: Icon }) => (
                  <DropdownMenu.Item key={href} asChild className={option}>
                    <Link href={href}>
                      <Icon aria-hidden="true" strokeWidth={1.75} className="size-[18px] text-muted" />
                      {label}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </li>
      </ul>
    </nav>
  );
}
