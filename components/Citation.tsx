"use client"; // opens when you point at it or tap it

import { useRef, useState } from "react";

// The small tag after a claim, such as [Yahoo] or [Nov call p.25]. Pointing at it,
// tapping it or tabbing to it shows the full source and its date.

export type Source = { text: string; tag: string; url?: string };

const WIDTH = 256; // of the box that opens, in pixels

export function Citation({ source }: { source: Source }) {
  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState(0);
  const button = useRef<HTMLButtonElement>(null);

  function show() {
    // Keeps the box on the screen when the tag is near the right edge.
    const left = button.current?.getBoundingClientRect().left ?? 0;
    setShift(Math.min(0, document.documentElement.clientWidth - left - WIDTH - 16));
    setOpen(true);
  }

  return (
    <span
      className="relative ml-1 inline-block align-baseline"
      onPointerEnter={(event) => event.pointerType === "mouse" && show()}
      onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-label={`Source: ${source.text}`}
        onClick={show}
        onFocus={show}
        className={`whitespace-nowrap rounded border px-1 font-mono text-[10px] leading-4 transition-colors print:border-0 print:px-0 ${
          open ? "border-accent text-foreground" : "border-line text-muted"
        }`}
      >
        {source.tag}
      </button>
      {open && (
        // The see-through strip at the top lets the mouse cross from tag to box.
        <span className="absolute top-full z-10 block pt-1.5 print:hidden" style={{ left: shift, width: WIDTH }}>
          <span className="arrive block rounded-lg border border-line-strong bg-surface p-3 text-left text-xs leading-5 shadow-lg shadow-black/60">
            <span className="block text-muted">Source</span>
            <span className="block text-foreground">{source.text}</span>
            {source.url && (
              <a href={source.url} target="_blank" rel="noreferrer" className="mt-1 block text-accent underline">
                Open the page
              </a>
            )}
          </span>
        </span>
      )}
    </span>
  );
}
