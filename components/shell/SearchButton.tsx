"use client"; // opens the command palette

import { Search } from "lucide-react";
import { useSyncExternalStore } from "react";
import { openPalette } from "@/lib/browser/palette";

// The box in the top bar. It looks like a search field, but clicking it opens the
// command palette. The shortcut shown is the one for your computer.

const never = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

export function SearchButton() {
  const mac = useSyncExternalStore(never, isMac, () => true);
  return (
    <button
      type="button"
      onClick={() => openPalette()}
      aria-keyshortcuts="Meta+K Control+K"
      className="flex h-9 w-full max-w-md items-center gap-2.5 rounded-full border border-line-strong bg-surface pl-3.5 pr-2 text-left text-sm text-muted transition-colors hover:border-faint hover:text-foreground"
    >
      <Search aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
      <span className="flex-1 truncate">Search or ask…</span>
      <kbd className="hidden rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] sm:block">{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}
