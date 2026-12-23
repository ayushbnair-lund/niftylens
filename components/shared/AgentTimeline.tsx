"use client"; // updates live while the agent works

import {
  Building2, Calculator, Check, ChartCandlestick, ChevronDown, FileSearch, Gauge, Landmark, Percent, Scale, Search, ShieldCheck, X,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import type { Step } from "@/lib/types";

// The live list of what the agent does: which tool it picked, what it asked for,
// what came back and how long it took. Every line is a real lookup, and the arrow
// opens the exact data the tool returned.

const TOOLS: Record<string, { label: string; icon: LucideIcon }> = {
  search_company: { label: "Looking up the company", icon: Search },
  get_snapshot: { label: "Reading today's price and multiples", icon: Gauge },
  get_financials: { label: "Reading the accounts", icon: Landmark },
  get_ratios: { label: "Reading the ratios", icon: Percent },
  compare_peers: { label: "Comparing with peers", icon: Building2 },
  get_valuation_range: { label: "Reading the fair value range", icon: Scale },
  get_dcf: { label: "Reading the discounted cash flow", icon: Calculator },
  search_documents: { label: "Searching earnings calls and the annual report", icon: FileSearch },
  get_price_history: { label: "Reading the price history", icon: ChartCandlestick },
  check_numbers: { label: "Checking every number in the note", icon: ShieldCheck },
};
export const toolLabel = (tool: string) => TOOLS[tool]?.label ?? tool;
export const toolIcon = (tool: string) => TOOLS[tool]?.icon ?? Search;
export const TOOL_NAMES = Object.keys(TOOLS).filter((tool) => tool !== "check_numbers");

export function AgentTimeline({
  steps,
  working = false,
  writing = false,
  ms,
  title,
  action,
}: {
  steps: Step[];
  working?: boolean;
  writing?: boolean;
  ms?: number; // how long the finished run took
  title?: string; // shown instead of "Agent working"
  action?: ReactNode; // a button at the right end of the title bar
}) {
  const waiting = steps.some((step) => step.summary === undefined);
  const count = `${steps.length} step${steps.length === 1 ? "" : "s"}`;
  return (
    <section aria-label="Agent steps" className="overflow-hidden rounded-xl border border-line bg-raise print:hidden">
      <header className="flex min-h-11 items-center justify-between gap-4 border-b border-line px-4 font-mono text-xs text-muted">
        {working && title ? (
          <p>{title}</p>
        ) : working ? (
          <p>
            <span className="shimmer">Agent working</span>
            {steps.length > 0 && ` · step ${steps.length}`} · <Seconds />
          </p>
        ) : (
          <p>
            Agent finished · {count}
            {ms ? ` · ${(ms / 1000).toFixed(1)}s` : ""}
          </p>
        )}
        {!working && action}
      </header>
      {/* "user" means nothing slides for people who ask their device for less motion. */}
      <MotionConfig reducedMotion="user">
      <ol className="px-4 py-4">
        {steps.map((step, index) => (
          <Row
            key={step.id}
            step={step}
            last={index === steps.length - 1 && !(working && !waiting)}
          />
        ))}
        {working && !waiting && (
          <Row
            key={`thinking-${steps.length}-${writing}`}
            title={steps.length === 0 ? "Deciding what to look up" : writing ? "Writing the note" : "Reading the results"}
            last
          />
        )}
      </ol>
      </MotionConfig>
    </section>
  );
}

// One line of the list. With no step, it is the agent thinking between lookups.
function Row({ step, title, last }: { step?: Step; title?: string; last: boolean }) {
  const [open, setOpen] = useState(false);
  const still = useReducedMotion();
  const live = !step || step.summary === undefined;
  const failed = step?.summary === "Failed";
  const Icon = step ? TOOLS[step.tool]?.icon : undefined;
  const text = title ?? toolLabel(step!.tool);
  return (
    <motion.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="relative grid grid-cols-[1.5rem_minmax(0,1fr)_auto] gap-x-3 pb-5 last:pb-0"
    >
      {/* The line that joins this step to the next one. */}
      {!last && <span aria-hidden="true" className="absolute bottom-0 left-3 top-7 w-px bg-line-strong" />}
      <span aria-hidden="true" className="relative flex size-6 items-center justify-center">
        {live && !Icon ? (
          <span className="live-dot relative size-2 rounded-full bg-accent" />
        ) : (
          Icon && <Icon strokeWidth={1.75} className={`size-[18px] ${live ? "text-accent" : "text-muted"}`} />
        )}
      </span>
      <div className="min-w-0">
        <p className={`text-[15px] leading-6 ${live ? "shimmer w-fit" : ""}`}>{text}</p>
        {step && step.tool !== "check_numbers" && (
          <p className="truncate font-mono text-xs leading-5 text-faint" title={`${step.tool}(${step.input})`}>
            {step.tool}({step.input})
          </p>
        )}
        {step?.summary !== undefined && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`mt-0.5 text-pretty font-mono text-[13px] leading-5 ${failed ? "text-down-text" : "text-muted"}`}
          >
            {step.summary}
          </motion.p>
        )}
        <AnimatePresence initial={false}>
          {open && step && (
            <motion.div
              id={`raw-${step.id}`}
              initial={still ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={still ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <pre
                tabIndex={0}
                aria-label={`What ${step.tool} returned`}
                className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-background p-3 font-mono text-[11px] leading-[1.6] text-muted"
              >
                {JSON.stringify(step.output, null, 2)}
              </pre>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex h-6 items-center gap-2 font-mono text-xs text-faint">
        {step?.ms !== undefined && <span className="tabular-nums">{(step.ms / 1000).toFixed(1)}s</span>}
        {!live && (failed ? <X aria-label="Failed" className="size-4 text-down-text" /> : <Check aria-label="Done" strokeWidth={2.5} className="size-4 text-accent" />)}
        {step?.output !== undefined ? (
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls={`raw-${step.id}`}
            aria-label={`${open ? "Hide" : "Show"} the data from ${step.tool}`}
            className="grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            <ChevronDown aria-hidden="true" className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        ) : (
          <span className="size-6" />
        )}
      </div>
    </motion.li>
  );
}

// Counts up while you wait: "4.2s".
function Seconds() {
  const [tenths, setTenths] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => setTenths(Math.floor((performance.now() - started) / 100)), 100);
    return () => clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{(tenths / 10).toFixed(1)}s</span>;
}
