"use client"; // the list is kept in this browser

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { clearThreads, deleteThread, onThreadsChange, readThreads, threadLink, type Thread } from "@/lib/browser/history";

// Every conversation this browser remembers. Opening one brings back all of it.

const NONE: Thread[] = [];
const when = (date: string) =>
  new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function HistoryList() {
  const threads = useSyncExternalStore(onThreadsChange, readThreads, () => NONE);
  const [sure, setSure] = useState(false); // asked to clear everything, not yet confirmed

  if (threads.length === 0) {
    return (
      <div className="mt-8 max-w-xl rounded-xl border border-line bg-raise p-6">
        <h2 className="font-semibold">Nothing here yet</h2>
        <p className="mt-2 text-muted">Questions you ask are kept in this browser, with every step the agent took.</p>
        <Link href="/app/research" className="mt-5 inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110 active:scale-[0.98]">
          Ask a question
        </Link>
      </div>
    );
  }

  const small = "rounded-full border border-line-strong px-3.5 py-1.5 text-sm transition-colors hover:border-faint";
  return (
    <>
      <div className="mt-6 flex min-h-9 flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted">{threads.length === 1 ? "1 conversation" : `${threads.length} conversations`}, kept in this browser only.</p>
        {sure ? (
          <div className="flex items-center gap-2">
            Delete all of them?
            <button type="button" autoFocus onClick={() => { clearThreads(); setSure(false); }} className={`${small} text-down-text`}>Delete all</button>
            <button type="button" onClick={() => setSure(false)} className={small}>Keep them</button>
          </div>
        ) : (
          <button type="button" onClick={() => setSure(true)} className={`${small} text-muted hover:text-foreground`}>Clear all</button>
        )}
      </div>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {threads.map((thread) => {
          const [first, ...more] = thread.turns;
          const seconds = thread.turns.reduce((total, turn) => total + (turn.ms ?? 0), 0) / 1000;
          return (
            <li key={thread.id} className="group relative flex items-start gap-3 py-4 pl-1 transition-colors hover:bg-raise">
              <div className="min-w-0 flex-1">
                {/* The link covers the whole row. The delete button sits above it. */}
                <Link href={threadLink(thread)} className="text-pretty font-medium leading-6 after:absolute after:inset-0">{first.question}</Link>
                {more.map((turn, index) => (
                  <p key={index} className="mt-1 truncate border-l border-line-strong pl-3 text-sm leading-6 text-muted">{turn.question}</p>
                ))}
                <p className="mt-1.5 flex flex-wrap gap-x-4 text-xs text-muted">
                  <span className="text-foreground">{thread.name}</span>
                  <time dateTime={thread.updated}>{when(thread.updated)}</time>
                  {seconds > 0 && <span className="font-mono">{seconds.toFixed(1)}s</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteThread(thread.id)}
                aria-label={`Delete "${first.question}"`}
                className="relative z-[1] grid size-10 shrink-0 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-foreground"
              >
                <Trash2 aria-hidden="true" strokeWidth={1.75} className="size-[18px]" />
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
