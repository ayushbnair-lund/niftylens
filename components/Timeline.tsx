"use client"; // updates live while the agent works

import { useEffect, useState, type ReactNode } from "react";
import type { Step } from "@/lib/types";

// The live list of what the agent does: which tool it picked, what it asked for,
// what came back and how long it took. Nothing is hidden, and nothing is made up:
// every line is a real lookup.

const LABELS: Record<string, string> = {
  search_company: "Looking up the company",
  get_snapshot: "Reading today's price and multiples",
  get_financials: "Reading the accounts",
  get_ratios: "Reading the ratios",
  compare_peers: "Comparing with peers",
  get_valuation_range: "Reading the fair value range",
  get_dcf: "Reading the discounted cash flow",
  search_documents: "Searching earnings calls and the annual report",
  get_price_history: "Reading the price history",
  check_numbers: "Checking every number in the note",
};

export function Timeline({
  steps,
  working = false,
  writing = false,
  action,
}: {
  steps: Step[];
  working?: boolean;
  writing?: boolean;
  action?: ReactNode; // a button at the right end of the title bar
}) {
  const waiting = steps.some((step) => step.summary === undefined);
  const lookups = steps.filter((step) => step.tool !== "check_numbers").length;
  return (
    <section aria-label="Agent steps" className="mt-5 overflow-hidden rounded-xl border border-line bg-raise print:hidden">
      <header className="flex min-h-11 items-center justify-between gap-4 border-b border-line px-4 font-mono text-xs text-muted">
        <p aria-live="polite">
          {working ? <span className="shimmer">Agent working</span> : "Agent steps"}
          {lookups > 0 && `, ${lookups} lookup${lookups === 1 ? "" : "s"}`}
        </p>
        {working ? <Seconds /> : action}
      </header>
      <ol className="px-4 py-4">
        {steps.map((step, index) => (
          <Row
            key={step.id}
            live={step.summary === undefined}
            last={index === steps.length - 1 && !(working && !waiting)}
            title={LABELS[step.tool] ?? step.tool}
            time={step.ms === undefined ? undefined : `${(step.ms / 1000).toFixed(1)}s`}
          >
            <p className="truncate font-mono text-xs text-muted">
              {step.tool}({step.input})
            </p>
            {step.summary !== undefined && (
              <p className="arrive mt-1 font-mono text-[13px] leading-5">{step.summary}</p>
            )}
            {step.links && step.links.length > 0 && (
              <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {step.links.map((link) => (
                  <li key={link.url}>
                    <a href={link.url} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
                      {link.title}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Row>
        ))}
        {working && !waiting && (
          <Row
            key={`thinking-${steps.length}-${writing}`}
            live
            last
            title={steps.length === 0 ? "Deciding what to look up" : writing ? "Writing the note" : "Reading the results"}
          />
        )}
      </ol>
    </section>
  );
}

// One line of the list. The mark on the left pulses while the step runs, then
// becomes a tick. A thin line joins it to the next one.
function Row({
  live,
  last,
  title,
  time,
  children,
}: {
  live: boolean;
  last: boolean;
  title: string;
  time?: string;
  children?: ReactNode;
}) {
  return (
    <li className="arrive relative grid grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-x-3 pb-5 last:pb-0">
      {!last && <span aria-hidden="true" className="absolute bottom-0 left-2.5 top-6 w-px bg-line" />}
      <span aria-hidden="true" className="flex h-6 items-center justify-center">
        {live ? (
          <span className="live-dot relative size-2 rounded-full bg-accent" />
        ) : (
          <span className="font-mono text-sm font-semibold text-accent">✓</span>
        )}
      </span>
      <div className="min-w-0">
        <p className={`text-[15px] leading-6 ${live ? "shimmer w-fit" : ""}`}>{title}</p>
        {children}
      </div>
      <span className="pt-1 font-mono text-xs text-muted">{time}</span>
    </li>
  );
}

// Counts up while you wait.
function Seconds() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((old) => old + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span>{seconds}s</span>;
}
