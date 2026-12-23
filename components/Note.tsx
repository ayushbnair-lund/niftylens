"use client"; // the source tags open when tapped

import Markdown from "react-markdown";
import { Citation, type Source } from "@/components/Citation";
import { niceDate } from "@/lib/format";
import type { DocumentLink, Step } from "@/lib/types";

// A finished research note. The agent writes its source after every claim, such as
// "(Source: Yahoo Finance via yfinance, as of 2026-12-22)". Each one becomes a small
// tag, and the sources are listed once at the end, which is what a printout shows.

function shortTag(source: string) {
  const page = source.match(/pages? ([\d, and]+)$/)?.[1];
  const call = source.match(/^Earnings call, (\w{3})/)?.[1];
  if (call) return `${call} call${page ? ` p.${page}` : ""}`;
  if (source.startsWith("Annual report")) return `Annual report${page ? ` p.${page}` : ""}`;
  if (source.startsWith("NiftyLens DCF")) return "DCF";
  if (source.startsWith("Yahoo")) return "Yahoo";
  return "Source";
}

function tagSources(answer: string, links: DocumentLink[]) {
  const sources: Source[] = [];
  const text = answer.replace(/\s*\(Source: ([^()]*)\)/g, (_, inside: string) =>
    inside
      .split(";")
      .map((part) => part.replace(/^\s*Source:/, "").trim())
      .filter(Boolean)
      .map((part) => {
        // "as of 2026-12-22" becomes "as of 22 December 2026".
        const full = part.replace(/\d{4}-\d{2}-\d{2}/g, niceDate);
        let index = sources.findIndex((source) => source.text === full);
        if (index < 0) {
          const url = links.find((link) => link.title === part)?.url;
          index = sources.push({ text: full, tag: shortTag(part), url }) - 1;
        }
        return `[${index + 1}](#source-${index + 1})`;
      })
      .join(""),
  );
  return { text, sources };
}

export function Note({ run }: { run: { answer: string; steps: Step[] } }) {
  const { text, sources } = tagSources(run.answer, run.steps.flatMap((step) => step.links ?? []));
  return (
    <article className="mt-8 max-w-[68ch] leading-7">
      <Markdown
        components={{
          h2: ({ children }) => (
            <h2 className="mt-7 break-after-avoid text-lg font-semibold tracking-tight">{children}</h2>
          ),
          p: ({ children }) => <p className="mt-2 text-pretty">{children}</p>,
          ul: ({ children }) => <ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-muted">{children}</ul>,
          a: ({ href, children }) => {
            const source = sources[Number(href?.match(/^#source-(\d+)$/)?.[1]) - 1];
            return source ? <Citation source={source} /> : <>{children}</>;
          },
        }}
      >
        {text}
      </Markdown>
      {sources.length > 0 && (
        <section className="mt-8 border-t border-line pt-4 text-sm leading-6 text-muted">
          <h2>Sources</h2>
          <ul className="mt-1">
            {sources.map((source) => (
              <li key={source.text}>
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
                    {source.text}
                  </a>
                ) : (
                  source.text
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
