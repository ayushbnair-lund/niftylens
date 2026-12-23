"use client"; // the timeline counts seconds while the agent works

import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import type { DocumentLink, Step } from "@/lib/types";

// How a run looks: the timeline of agent steps, and the finished note. Used on
// the research page and for notes saved to an account.

// Sources appear after every claim, so they are shown small and grey: stars make
// them italic, which Note styles below. Company documents link to the exact page.
function quietSources(answer: string, links: DocumentLink[]) {
  return answer.replace(/\((Source: [^()]*)\)/g, (_, source: string) => {
    let text = source;
    // Longest first, so "page 12" isn't mistaken for "page 1".
    for (const link of [...links].sort((a, b) => b.title.length - a.title.length)) {
      if (!text.includes(`[${link.title}`)) {
        text = text.replace(new RegExp(`${link.title}(?!\\d)`), `[${link.title}](${link.url})`);
      }
    }
    return `*(${text})*`;
  });
}

// What the agent looked up, in order. The point is that nothing is hidden.
export function Timeline({
  steps,
  working = false,
  writing = false,
}: {
  steps: Step[];
  working?: boolean;
  writing?: boolean;
}) {
  const waiting = steps.some((step) => step.summary === undefined);
  return (
    <div className="mt-4 border border-line px-4 py-3 font-mono text-xs print:hidden">
      <h2 className="text-muted">Agent steps</h2>
      <ol className="mt-2 space-y-2">
        {steps.map((step) => (
          <li key={step.id} className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-accent">{step.tool}</span>
            <span className="text-muted">({step.input})</span>
            <span className="basis-full sm:flex-1 sm:basis-0">{step.summary ?? "Looking up..."}</span>
            {step.ms !== undefined && (
              <span className="text-muted">{(step.ms / 1000).toFixed(1)}s</span>
            )}
            {step.links?.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="basis-full pl-4 text-muted underline hover:text-foreground"
              >
                {link.title}
              </a>
            ))}
          </li>
        ))}
      </ol>
      {working && !waiting && (
        <p className="mt-2" aria-live="polite">
          {steps.length === 0
            ? "Deciding what to look up"
            : writing
              ? "Writing the note"
              : "Reading the results"}
          ... <Seconds />
        </p>
      )}
    </div>
  );
}

// Counts up while you wait.
function Seconds() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((old) => old + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="text-muted">{seconds}s</span>;
}

export function Note({ run }: { run: { answer: string; steps: Step[] } }) {
  const links = run.steps.flatMap((step) => step.links ?? []);
  return (
    <article className="mt-6 leading-7">
      <Markdown
        components={{
          h2: ({ children }) => (
            <h2 className="mt-6 break-after-avoid font-semibold text-accent">{children}</h2>
          ),
          p: ({ children }) => <p className="mt-2">{children}</p>,
          ul: ({ children }) => <ul className="mt-2 list-disc space-y-1 pl-5">{children}</ul>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
              {children}
            </a>
          ),
          em: ({ children }) => <span className="text-xs text-muted">{children}</span>,
        }}
      >
        {quietSources(run.answer, links)}
      </Markdown>
    </article>
  );
}
