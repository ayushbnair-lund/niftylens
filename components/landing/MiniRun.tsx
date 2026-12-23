"use client"; // plays when the page opens

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { toolIcon, toolLabel } from "@/components/shared/AgentTimeline";
import { usePlayer } from "@/components/landing/usePlayer";
import { researchLink } from "@/lib/links";
import type { SavedRun } from "@/lib/types";

// The small card over the mountains of gold: a real saved run, playing once.

export function MiniRun({ ticker, run }: { ticker: string; run: SavedRun }) {
  const box = useRef<HTMLElement>(null);
  const { steps, answer, finished } = usePlayer(run, box);
  const waiting = steps.some((step) => step.summary === undefined);
  const now = answer ? "Writing the note" : steps.length ? "Reading the results" : "Deciding what to look up";
  return (
    <section
      ref={box}
      aria-label={`A saved run: ${run.question}`}
      className="w-full rounded-xl border border-line-strong bg-raise shadow-2xl shadow-black"
    >
      <h2 className="border-b border-line px-4 py-3 text-[15px] font-medium">{run.question}</h2>
      <ol className="space-y-3 px-4 py-4">
        {/* Every step has its place from the start, so the card never changes size. */}
        {run.steps.map((step, index) => {
          const shown = steps[index];
          const done = shown?.summary !== undefined;
          const Icon = toolIcon(step.tool);
          return (
            <li key={step.id} className={`grid grid-cols-[1.125rem_minmax(0,1fr)_auto] items-center gap-x-3 text-sm ${shown ? "arrive" : "invisible"}`}>
              <Icon aria-hidden="true" strokeWidth={1.75} className={`size-[18px] ${done ? "text-muted" : "text-accent"}`} />
              <span className="truncate">
                <span className={done || !shown ? "" : "shimmer"}>{toolLabel(step.tool)}</span>
              </span>
              {done ? <Check aria-label="Done" strokeWidth={2.5} className="size-4 text-accent" /> : <span className="size-4" />}
            </li>
          );
        })}
      </ol>
      <p className="flex min-h-12 items-center border-t border-line px-4 text-sm">
        {finished ? (
          <Link href={researchLink(ticker, run.question)} className="inline-flex items-center gap-1.5 text-accent">
            Read the note it wrote
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        ) : (
          <span className={waiting ? "text-muted" : "shimmer"}>{waiting ? "Waiting for the database" : now}</span>
        )}
      </p>
    </section>
  );
}
