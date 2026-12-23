"use client"; // opens when you point at it

import { HoverCard } from "radix-ui";
import type { Source } from "@/lib/browser/sources";

// The small number after a claim. Pointing at it, or tabbing to it, shows the source
// and its date. Clicking it opens the Sources tab at that source.

export function CitationChip({ number, source, onOpen }: { number: number; source: Source; onOpen?: () => void }) {
  return (
    <HoverCard.Root openDelay={80} closeDelay={120}>
      <HoverCard.Trigger asChild>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Source ${number}: ${source.title}`}
          className="mx-0.5 inline-grid h-[18px] min-w-[18px] -translate-y-px place-items-center rounded-full bg-surface-2 px-1 align-middle font-mono text-[10px] leading-none text-muted transition-colors hover:bg-accent hover:text-black data-[state=open]:bg-accent data-[state=open]:text-black print:bg-transparent print:align-super"
        >
          {number}
        </button>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          sideOffset={6}
          collisionPadding={12}
          className="z-40 w-72 rounded-xl border border-line-strong bg-surface p-3.5 text-sm shadow-2xl shadow-black print:hidden"
        >
          <p className="leading-5">{source.title}</p>
          {source.excerpts[0] ? (
            <p className="mt-2 line-clamp-4 text-xs leading-5 text-muted">{source.excerpts[0]}</p>
          ) : (
            source.lookups.length > 0 && (
              <p className="mt-2 text-xs leading-5 text-muted">From {source.lookups.map((lookup) => lookup.tool).join(", ")}</p>
            )
          )}
          {source.url && (
            <a href={source.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-accent underline underline-offset-4">
              Open the page
            </a>
          )}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
