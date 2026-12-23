"use client"; // scrolls to the source you clicked

import { ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { toolLabel } from "@/components/shared/AgentTimeline";
import { noteSources } from "@/lib/browser/sources";
import type { Step } from "@/lib/types";

// The Sources tab: everything the note cites, in order. For a document, what the
// agent read on that page. For figures, which lookups they came from.

export function SourcesPanel({
  answer,
  steps,
  picked,
}: {
  answer: string;
  steps: Step[];
  picked: { index: number; at: number } | null; // the chip last clicked, and when
}) {
  const { sources, uncited } = useMemo(() => noteSources(answer, steps), [answer, steps]);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (picked) list.current?.children[picked.index]?.scrollIntoView({ block: "start" });
  }, [picked]);

  if (sources.length === 0) {
    return <p className="text-sm text-muted">Ask a question, and every source its answer uses is listed here.</p>;
  }
  return (
    <>
      <ol ref={list} className="space-y-3">
        {sources.map((source, index) => (
          <li
            key={source.title}
            className={`scroll-mt-32 rounded-xl xl:scroll-mt-6 border p-4 transition-colors ${picked?.index === index ? "border-accent bg-surface" : "border-line"}`}
          >
            <div className="flex gap-3">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-2 font-mono text-[11px] text-muted">
                {index + 1}
              </span>
              <div className="min-w-0 text-sm">
                <p className="leading-6">{source.title}</p>
                {source.lookups.length > 0 && (
                  <ul className="mt-2 space-y-2 text-xs leading-5 text-muted">
                    {source.lookups.map((lookup, place) => (
                      <li key={place}>
                        {toolLabel(lookup.tool)}
                        <span className="block font-mono text-faint">{lookup.summary}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {source.excerpts.map((excerpt) => (
                  <blockquote key={excerpt} className="mt-2 max-h-56 overflow-y-auto border-l-2 border-line-strong pl-3 text-[13px] leading-6 text-muted">
                    {excerpt}
                  </blockquote>
                ))}
                {source.url && (
                  <a href={source.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-accent underline underline-offset-4">
                    Open the page
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </a>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      {uncited.length > 0 && (
        <div className="mt-6 text-sm">
          <h3 className="text-muted">Also read, but not cited</h3>
          <ul className="mt-2 space-y-1.5">
            {uncited.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noreferrer" className="text-muted underline underline-offset-4 transition-colors hover:text-foreground">
                  {link.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
