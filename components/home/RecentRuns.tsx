"use client"; // the list is kept in this browser

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { onThreadsChange, readThreads, threadLink, type Thread } from "@/lib/browser/history";

// The last few conversations from this browser, on the dashboard.

const NONE: Thread[] = [];

export function RecentRuns() {
  const threads = useSyncExternalStore(onThreadsChange, readThreads, () => NONE);
  return (
    <>
      <div className="flex items-baseline justify-between gap-6">
        <h2 className="text-lg font-semibold tracking-tight">Your recent research</h2>
        {threads.length > 0 && (
          <Link href="/app/history" className="text-sm text-muted underline underline-offset-4 transition-colors hover:text-foreground">
            See all
          </Link>
        )}
      </div>
      {threads.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Nothing yet. Questions you ask are kept here, in this browser only.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {threads.slice(0, 5).map((thread) => (
            <li key={thread.id}>
              <Link href={threadLink(thread)} className="grid gap-x-6 gap-y-1 px-1 py-3 transition-colors hover:bg-raise sm:grid-cols-[1fr_auto]">
                <span className="truncate">{thread.turns[0].question}</span>
                <span className="text-sm text-muted">
                  {thread.name}, {new Date(thread.updated).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
