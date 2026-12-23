import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { FootballField } from "@/components/charts/FootballField";
import { Tilt } from "@/components/landing/Tilt";
import { Note } from "@/components/shared/Note";
import type { FullYear, Overview } from "@/lib/data/companies";
import type { Dcf } from "@/lib/data/dcf";
import type { Excerpt } from "@/lib/agent/documents";
import { crore, percent } from "@/lib/format";
import type { SavedRun } from "@/lib/types";

// Four things you get. Each card shows the real thing, with today's figures.

export function Features({ search, overview, dcf, run, latest }: { search?: Excerpt & { ticker: string; query: string }; overview?: Overview; dcf?: Dcf; run?: SavedRun; latest?: FullYear }) {
  const keyNumbers = run?.answer.split(/\n(?=## )/).find((part) => part.startsWith("## Key numbers"));
  return (
    <section aria-labelledby="features-title" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
      <h2 id="features-title" className="headline text-4xl sm:text-5xl">What you get</h2>
      <div className="mt-12 grid gap-4 lg:grid-cols-12 lg:gap-6">
        {search && (
          <Card className="lg:col-span-7" title="Answers from the filings, down to the page" words="The agent searches earnings calls and annual reports, and links to the exact page.">
            <p className="font-mono text-xs text-faint">search_documents({search.ticker}, {search.query})</p>
            <Passage text={search.text} find={/order book/i} />
            <a href={search.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm text-accent underline underline-offset-4">
              {search.title}, page {search.page}
              <ArrowUpRight aria-hidden="true" className="size-3.5" />
            </a>
          </Card>
        )}
        {overview && (
          <Card className="lg:col-span-5" title="Fair value as a range" words="Titan today, against what similar companies' prices and its own cash flow suggest.">
            <FootballField overview={overview} dcf={dcf} brief />
          </Card>
        )}
        {keyNumbers && run && (
          <Card className="lg:col-span-5" title="A source on every number" words="Point at a number to see where it came from and on what date.">
            <Note answer={keyNumbers.replace(/^## .*\n/, "")} steps={run.steps} small />
          </Card>
        )}
        {latest && (
          <Card className="lg:col-span-7" title="Every formula in the open" words="No black box. The methodology page lists each formula, choice and limit.">
            <div className="space-y-5">
              {FORMULAS.map(({ name, words, top, bottom, less, result }) => {
                const value = latest.figures[result];
                const [above, below] = [latest.figures[top], latest.figures[bottom]];
                if (value == null || above == null || below == null) return null;
                return (
                  <div key={name}>
                    <p className="text-sm">
                      {name} <span className="text-muted">= {words}</span>
                    </p>
                    <p className="mt-1.5 font-mono text-[13px] leading-6 text-muted">
                      {crore(above)} / {less ? `(${crore(below)} - ${crore(latest.figures[less] ?? 0)})` : crore(below)} ={" "}
                      <span className="text-foreground">{percent(value)}</span>
                    </p>
                  </div>
                );
              })}
            </div>
            <p className="mt-5 text-xs text-faint">Titan, {latest.year}</p>
            <Link href="/app/methodology" className="mt-4 inline-block text-sm text-accent underline underline-offset-4">
              Read the methodology
            </Link>
          </Card>
        )}
      </div>
    </section>
  );
}

// The answers come from the database. Nothing is worked out here.
const FORMULAS = [
  { name: "EBITDA margin", words: "EBITDA / Revenue", top: "ebitda_cr", bottom: "revenue_cr", result: "ebitda_margin" },
  { name: "ROCE", words: "EBIT / (Total assets - Current liabilities)", top: "ebit_cr", bottom: "total_assets_cr", less: "current_liabilities_cr", result: "roce" },
];

function Card({ title, words, className, children }: { title: string; words: string; className: string; children: ReactNode }) {
  return (
    <Tilt className={`flex flex-col ${className}`}>
      <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 max-w-[52ch] text-pretty text-muted">{words}</p>
      <div className="mt-6 flex-1 rounded-lg border border-line bg-background p-4 sm:p-5">{children}</div>
    </Tilt>
  );
}

// The part of a page around the words that were searched for, with those words marked.
function Passage({ text: page, find }: { text: string; find: RegExp }) {
  const text = page.replace(/\s+/g, " ").trim();
  const at = Math.max(text.search(find), 0);
  const from = Math.min(at - 60, text.length - 620); // near the end of a page, start earlier
  const start = from <= 0 ? 0 : text.indexOf(" ", from) + 1;
  const end = text.length - start < 620 ? text.length : text.lastIndexOf(" ", start + 620);
  const shown = text.slice(start, end);
  const parts = shown.split(new RegExp(`(${find.source})`, "gi"));
  return (
    <blockquote className="mt-3 text-pretty text-[15px] leading-7 text-muted lg:text-[17px] lg:leading-8">
      {start > 0 && "… "}
      {parts.map((part, index) => (index % 2 ? <mark key={index} className="rounded bg-accent/20 px-0.5 text-foreground">{part}</mark> : part))}
      {end < text.length && " …"}
    </blockquote>
  );
}
