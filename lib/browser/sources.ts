import { niceDate } from "../format.ts";
import type { Step } from "@/lib/types";

// Finds the sources in a finished note. The agent writes one after every claim, such
// as "(Source: Yahoo Finance via yfinance, as of 2026-12-22)". Each becomes a number,
// and the Sources tab lists what is behind it.

export type Source = {
  title: string; // "Earnings call, November 2026, page 5"
  kind: "filing" | "data" | "dcf";
  url?: string; // opens the PDF at the right page
  excerpts: string[]; // what the agent read on that page
  lookups: { tool: string; summary: string }[]; // which tools returned these figures
};

// Finds one "(Source: ...)". The source may have brackets of its own, as Infosys's does:
// "(Source: Yahoo Finance via yfinance (converted from US dollars), as of 2026-12-23)".
export const CITATION = String.raw`\(Source: ((?:[^()]|\([^()]*\))*)\)`;

type Excerpt = { citation: string; text: string; url: string };

const excerptsIn = (steps: Step[]) =>
  steps.flatMap((step) => (step.output as { excerpts?: Excerpt[] } | undefined)?.excerpts ?? []);

export function noteSources(answer: string, steps: Step[]) {
  const sources: Source[] = [];
  const read = excerptsIn(steps);
  const links = steps.flatMap((step) => step.links ?? []);

  function numberOf(part: string) {
    const title = part.replace(/\d{4}-\d{2}-\d{2}/g, niceDate); // "as of 22 December 2026"
    const known = sources.findIndex((source) => source.title === title);
    if (known >= 0) return known + 1;
    const kind = part.startsWith("NiftyLens DCF") ? "dcf" : /page/.test(part) ? "filing" : "data";
    return sources.push({
      title,
      kind,
      url: links.find((link) => link.title === part)?.url,
      excerpts: read.filter((excerpt) => excerpt.citation === `Source: ${part}`).map((excerpt) => excerpt.text),
      lookups:
        kind === "filing"
          ? []
          : steps
              .filter((step) => {
                const from = (step.output as { source?: string } | undefined)?.source;
                return from && (from === "NiftyLens DCF") === (kind === "dcf");
              })
              .map((step) => ({ tool: step.tool, summary: step.summary ?? "" })),
    });
  }

  // Each "(Source: ...)" becomes a link such as [2](#source-2), which the note draws
  // as a chip. One pair of brackets can hold several, split by semicolons.
  const text = answer.replace(new RegExp(`\\s*${CITATION}`, "g"), (_, inside: string) =>
    inside
      .split(";")
      .map((part) => part.replace(/^\s*Source:/, "").trim())
      .filter((part, index, parts) => part && parts.indexOf(part) === index)
      .map((part) => `[${numberOf(part)}](#source-${numberOf(part)})`)
      .join(""),
  );

  // Pages the search found that the note didn't end up citing.
  const uncited = links.filter(
    (link, index) =>
      !sources.some((source) => source.url === link.url) &&
      links.findIndex((other) => other.url === link.url) === index,
  );
  return { text, sources, uncited };
}
