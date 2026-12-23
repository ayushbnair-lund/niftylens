"use client"; // a player with buttons

import { ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { AgentTimeline } from "@/components/shared/AgentTimeline";
import { usePlayer } from "@/components/landing/usePlayer";
import { Note } from "@/components/shared/Note";
import { niceDate } from "@/lib/format";
import { liveLink } from "@/lib/links";
import { noteSources } from "@/lib/browser/sources";
import type { SavedRun } from "@/lib/types";

// A whole saved run, played like a video: the agent's steps on the left, and the note
// writing itself on the right.

export function WatchRun({ ticker, run }: { ticker: string; run: SavedRun }) {
  const box = useRef<HTMLDivElement>(null);
  const { steps, answer, playing, finished, speed, setSpeed, toggle } = usePlayer(run, box);
  const [picked, setPicked] = useState<number | null>(null);
  const sources = useMemo(() => noteSources(run.answer, run.steps).sources, [run]);
  const source = picked === null ? undefined : sources[picked];

  return (
    <section id="watch" aria-labelledby="watch-title" className="mx-auto max-w-7xl scroll-mt-0 px-5 py-24 sm:px-8 lg:py-32">
      <h2 id="watch-title" className="headline text-4xl sm:text-5xl">Watch it think</h2>
      <p className="mt-4 max-w-[60ch] text-pretty text-muted">
        A real run from {niceDate(run.date)}, played back. The lookups, results and note are exactly what the agent produced. Only the pauses are made up.
      </p>

      <div ref={box} className="mt-10 rounded-xl border border-line-strong">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line-strong px-4 py-3 sm:px-6">
          <p className="mr-auto min-w-48 text-lg font-semibold tracking-tight">{run.question}</p>
          <div role="group" aria-label="Speed" className="flex rounded-full border border-line-strong p-0.5 font-mono text-sm">
            {[1, 2].map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={speed === option}
                onClick={() => setSpeed(option)}
                className={`rounded-full px-3 py-1 transition-colors ${speed === option ? "bg-surface-2 text-foreground" : "text-muted hover:text-foreground"}`}
              >
                {option}x
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggle}
            className="inline-flex w-32 items-center justify-center gap-2 rounded-full border border-line-strong py-1.5 text-sm transition-colors hover:border-faint"
          >
            {playing ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
            {playing ? "Pause" : finished ? "Play again" : "Play"}
          </button>
          <Link
            href={liveLink(ticker, run.question)}
            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-black transition hover:brightness-110 active:scale-[0.98]"
          >
            Run this live
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>

        <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="p-4 sm:p-6 lg:border-r lg:border-line-strong">
            {/* A hidden copy of the finished list keeps the space, so nothing jumps. */}
            <div className="grid [&>*]:col-start-1 [&>*]:row-start-1">
              <div inert className="invisible">
                <AgentTimeline steps={run.steps} />
              </div>
              <div>
                <AgentTimeline steps={steps} working={!finished} writing={answer !== ""} title={`Replaying · step ${Math.max(steps.length, 1)} of ${run.steps.length}`} ms={run.ms} />
              </div>
            </div>
            <div aria-live="polite" className="mt-5 min-h-28 text-sm">
              {source ? (
                <div className="arrive rounded-xl border border-accent bg-surface p-4">
                  <p className="leading-6">
                    <span className="mr-2 font-mono text-xs text-muted">{picked! + 1}</span>
                    {source.title}
                  </p>
                  {source.excerpts[0] && <p className="mt-2 line-clamp-5 text-[13px] leading-6 text-muted">{source.excerpts[0]}</p>}
                  {source.lookups.length > 0 && (
                    <p className="mt-2 font-mono text-xs leading-5 text-muted">From {source.lookups.map((lookup) => lookup.tool).join(", ")}</p>
                  )}
                  {source.url && (
                    <a href={source.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-accent underline underline-offset-4">
                      Open the page
                      <ArrowUpRight aria-hidden="true" className="size-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <p className="max-w-[44ch] text-pretty leading-6 text-faint">
                  The small numbers in the note are its sources. Click one to see where a claim comes from.
                </p>
              )}
            </div>
          </div>
          <div className="grid border-t border-line-strong p-4 sm:p-6 lg:border-t-0 lg:p-8 [&>*]:col-start-1 [&>*]:row-start-1">
            <div inert className="invisible">
              <Note answer={run.answer} steps={run.steps} />
            </div>
            <div>
              <Note answer={answer} steps={run.steps} onCite={setPicked} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
