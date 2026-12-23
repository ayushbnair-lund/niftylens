"use client"; // the citation chips open and close

import { useMemo } from "react";
import Markdown from "react-markdown";
import { CitationChip } from "@/components/shared/CitationChip";
import { noteSources } from "@/lib/browser/sources";
import type { Step } from "@/lib/types";

// A research note. Every "(Source: ...)" the agent wrote is shown as a numbered chip.
// A printout lists the sources at the end instead, because paper has no chips to open.

export function Note({
  answer,
  steps,
  onCite,
  small = false,
}: {
  answer: string;
  steps: Step[];
  onCite?: (index: number) => void; // a chip was clicked
  small?: boolean;
}) {
  const { text, sources } = useMemo(() => noteSources(answer, steps), [answer, steps]);
  return (
    <article className={`max-w-[68ch] ${small ? "text-sm leading-6" : "leading-7"}`}>
      <Markdown
        components={{
          h2: ({ children }) => (
            <h3 className={`mt-6 break-after-avoid font-semibold tracking-tight first:mt-0 ${small ? "text-[15px]" : "text-lg"}`}>{children}</h3>
          ),
          p: ({ children }) => <p className="mt-2 text-pretty">{children}</p>,
          ul: ({ children }) => <ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-faint">{children}</ul>,
          a: ({ href, children }) => {
            const index = Number(href?.match(/^#source-(\d+)$/)?.[1]) - 1;
            const source = sources[index];
            return source ? (
              <CitationChip number={index + 1} source={source} onOpen={() => onCite?.(index)} />
            ) : (
              <>{children}</>
            );
          },
        }}
      >
        {text}
      </Markdown>
      {sources.length > 0 && (
        <ol className="mt-6 hidden list-decimal border-t border-line pl-5 pt-3 text-xs leading-5 text-muted print:block">
          {sources.map((source) => (
            <li key={source.title}>{source.title}</li>
          ))}
        </ol>
      )}
    </article>
  );
}
