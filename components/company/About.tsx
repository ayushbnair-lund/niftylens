"use client"; // opens to show the full text

import { useState } from "react";

// What the company does, in Yahoo's words. Long texts start shortened.
export function About({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 420;
  return (
    <div className="max-w-[68ch]">
      <p className={`text-pretty leading-7 ${long && !open ? "line-clamp-5" : ""}`}>{text}</p>
      <p className="mt-2 text-xs text-muted">
        {long && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mr-4 text-sm text-foreground underline underline-offset-4 transition-colors hover:text-accent">
            {open ? "Show less" : "Show all"}
          </button>
        )}
        Description from Yahoo Finance.
      </p>
    </div>
  );
}
