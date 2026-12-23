"use client"; // buttons and live updates

import { Check, Copy, FileDown, Link2, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { AgentTimeline } from "@/components/shared/AgentTimeline";
import { Note } from "@/components/shared/Note";
import type { Turn } from "@/components/research/ask";
import { niceDate } from "@/lib/format";

// One question in the conversation: the agent's steps, its note, and what you can do
// with it.

const button =
  "inline-flex items-center gap-2 rounded-full border border-line-strong px-3.5 py-1.5 text-sm text-muted transition-colors hover:border-faint hover:text-foreground";

// A button that says it worked for two seconds.
function CopyButton({ text, icon, label, done }: { text: () => string; icon: ReactNode; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this:", text()); // the browser blocked it
    }
  }
  return (
    <button type="button" onClick={copy} className={button}>
      {copied ? <Check aria-hidden="true" className="size-4 text-accent" /> : icon}
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}

export function TurnView({
  ticker,
  turn,
  onCite,
  onReplay,
  onRetry,
}: {
  ticker: string;
  turn: Turn;
  onCite: (index: number) => void;
  onReplay: () => void;
  onRetry: () => void;
}) {
  const { status, problem } = turn;
  return (
    <>
      <h2 className="text-balance text-xl font-semibold leading-7 tracking-tight">{turn.question}</h2>
      {turn.label && (
        <p className="mt-1 text-sm text-muted">
          {turn.label}
          {turn.date && `, written ${niceDate(turn.date)}`}
        </p>
      )}
      {turn.notice && <p className="mt-1 text-sm text-muted">{turn.notice}</p>}

      {(status !== "failed" || turn.steps.length > 0) && (
        <div className="mt-4">
          <AgentTimeline
            steps={turn.steps}
            working={status === "working"}
            writing={turn.answer !== ""}
            ms={turn.ms}
            action={
              status === "done" && (
                <button type="button" onClick={onReplay} className="text-foreground underline underline-offset-4 transition-colors hover:text-accent">
                  Replay
                </button>
              )
            }
          />
        </div>
      )}

      {turn.answer && status !== "failed" && (
        <div className="mt-6">
          <Note answer={turn.answer} steps={turn.steps} onCite={onCite} />
        </div>
      )}

      {status === "done" && (
        <div className="mt-6 flex flex-wrap gap-2 print:hidden">
          <CopyButton text={() => turn.answer} icon={<Copy aria-hidden="true" className="size-4" />} label="Copy" done="Copied" />
          <button type="button" onClick={() => window.print()} className={button}>
            <FileDown aria-hidden="true" className="size-4" />
            Export PDF
          </button>
          {turn.share && (
            <CopyButton
              text={() => `${location.origin}/app/research/${encodeURIComponent(ticker)}?run=${turn.share}`}
              icon={<Link2 aria-hidden="true" className="size-4" />}
              label="Share link"
              done="Link copied"
            />
          )}
        </div>
      )}

      {problem && (
        <div role="alert" className="mt-4 rounded-xl border border-line-strong bg-raise p-5">
          <p className="text-pretty">{problem.message}</p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {problem.limit ? (
              <>
                <Link href="/app/companies" className={button}>Browse companies</Link>
                <Link href="/app#examples" className={button}>Read saved runs</Link>
              </>
            ) : (
              <button type="button" onClick={onRetry} className={button}>
                <RotateCcw aria-hidden="true" className="size-4" />
                Try again
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
