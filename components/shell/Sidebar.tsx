"use client"; // knows which page is open, and can collapse

import { ArrowLeft, PanelLeftClose, PanelLeftOpen, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { PAGES, isHere } from "@/components/shell/pages";

// The menu on the left, on computers. Collapsed, it shows only the icons. Your
// choice is remembered in this browser.

const isClosed = () => document.documentElement.dataset.sidebar === "closed";
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
function toggle() {
  const closed = !isClosed();
  document.documentElement.dataset.sidebar = closed ? "closed" : "open";
  try {
    localStorage.setItem("sidebar", closed ? "closed" : "open");
  } catch {
    // Private browsing can refuse to store things. It still collapses.
  }
  listeners.forEach((listener) => listener());
}

const row = "flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-sm transition-colors";

function Item({ href, label, icon: Icon, here, closed }: { href: string; label: string; icon: LucideIcon; here: boolean; closed: boolean }) {
  return (
    <Link
      href={href}
      aria-current={here ? "page" : undefined}
      title={closed ? label : undefined}
      className={`${row} ${here ? "bg-surface-2 text-foreground" : "text-muted hover:bg-surface hover:text-foreground"}`}
    >
      <Icon aria-hidden="true" strokeWidth={1.75} className={`size-[18px] shrink-0 ${here ? "text-accent" : ""}`} />
      <span className="truncate closed:sr-only">{label}</span>
    </Link>
  );
}

export function Sidebar() {
  const path = usePathname();
  const closed = useSyncExternalStore(subscribe, isClosed, () => false);
  const Toggle = closed ? PanelLeftOpen : PanelLeftClose;
  const [research, ...others] = PAGES;
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line bg-raise p-3 md:flex closed:w-[3.75rem] print:hidden">
      <Link href="/app" className="flex h-9 items-center px-2.5 font-display text-xl font-extrabold tracking-tight">
        <span className="closed:sr-only">NiftyLens</span>
        <span aria-hidden="true" className="hidden closed:inline">N</span>
      </Link>
      <nav aria-label="App" className="mt-5 flex flex-1 flex-col gap-0.5">
        <div className="mb-3">
          <Item {...research} here={isHere(research.href, path)} closed={closed} />
        </div>
        {others.map((page) => (
          <Item key={page.href} {...page} here={isHere(page.href, path)} closed={closed} />
        ))}
      </nav>
      <Item href="/" label="Back to site" icon={ArrowLeft} here={false} closed={closed} />
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!closed}
        title={closed ? "Expand the menu" : undefined}
        className={`${row} text-muted hover:bg-surface hover:text-foreground`}
      >
        <Toggle aria-hidden="true" strokeWidth={1.75} className="size-[18px] shrink-0" />
        <span className="closed:sr-only">{closed ? "Expand" : "Collapse"}</span>
      </button>
    </aside>
  );
}
