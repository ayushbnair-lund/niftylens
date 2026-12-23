import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Fragment, Suspense } from "react";
import { DitherRidges } from "@/components/shared/DitherRidges";
import { Boot } from "@/components/landing/Boot";
import { Features } from "@/components/landing/Features";
import { HeroScene } from "@/components/landing/HeroScene";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { MiniRun } from "@/components/landing/MiniRun";
import { Proof } from "@/components/landing/Proof";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { TickerTape } from "@/components/landing/TickerTape";
import { TypedAsk } from "@/components/landing/TypedAsk";
import { WatchRun } from "@/components/landing/WatchRun";
import { EXAMPLES } from "@/lib/data/examples";
import { crore, percent, times } from "@/lib/format";
import { getLanding } from "@/lib/data/landing";
import { GITHUB, LINKEDIN, PORTFOLIO } from "@/lib/links";
import type { SavedRun } from "@/lib/types";

// The front page ("/"): the show. The tool itself starts at /app. Every number here
// comes from the database, a saved run or the test results.

const HEADLINE = "Equity research, done by an agent. Every number sourced.";

const bigButton =
  "sheen inline-flex items-center gap-2 rounded-full bg-accent font-semibold text-black transition hover:brightness-110 active:scale-[0.98]";

export default async function HomePage() {
  const { featured, date, tape, run, latest, overview, dcf, ridges, hills, search } = await getLanding();
  const day = date.replace(/ \d{4}$/, "");
  const figures = latest?.figures;
  const rows: [string, string][] = [
    ["Revenue", figures?.revenue_cr == null ? "n/a" : crore(figures.revenue_cr)],
    ["EBITDA margin", figures?.ebitda_margin == null ? "n/a" : percent(figures.ebitda_margin)],
    ["ROE", figures?.roe == null ? "n/a" : percent(figures.roe)],
    ["P/E", overview?.pe == null ? "n/a" : times(overview.pe)],
  ];

  return (
    <>
      <SmoothScroll />
      <Boot />

      {/* The opening. The coin stays put while you scroll, bursts, and lands as mountains.
          How the words and the card move with it is in app/globals.css. */}
      <div id="hero" className="hero">
        <div className="hero-view relative flex min-h-dvh flex-col overflow-clip">
          <HeroScene ridges={ridges} hills={hills} />
          {/* Darkens the left and the bottom, so the words are easy to read. */}
          <div aria-hidden="true" className="hero-shade pointer-events-none absolute inset-0" />

          <header className="relative mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
            <span className="headline text-xl">NiftyLens</span>
            <nav aria-label="Main" className="flex items-center gap-6 text-sm">
              <Link href="/app/methodology" className="hidden text-muted transition-colors hover:text-foreground sm:block">Methodology</Link>
              <Link href="/app/evals" className="hidden text-muted transition-colors hover:text-foreground sm:block">Evals</Link>
              <Link href="/app" className="rounded-full border border-line-strong bg-background/70 px-4 py-2 transition-colors hover:border-faint">Launch the agent</Link>
            </nav>
          </header>

          <main id="main" className="hero-stage relative mx-auto grid w-full max-w-7xl flex-1 items-center gap-x-12 gap-y-10 px-5 pb-8 pt-6 sm:px-8 sm:py-10">
            <div className="hero-words">
              <h1 className="max-w-[17ch] text-[2.5rem] leading-[0.98] sm:text-6xl lg:text-[3.25rem] xl:text-7xl">
                {/* Each word rises in glowing, then cools. */}
                {HEADLINE.split(" ").map((word, index) => (
                  <Fragment key={index}>
                    <span className="molten" style={{ "--word": index } as React.CSSProperties}>{word}</span>{" "}
                  </Fragment>
                ))}
              </h1>
              <p className="mt-5 max-w-[42ch] sm:mt-6 text-pretty leading-6 text-muted sm:text-lg sm:leading-7">
                Search for a company and ask a question. The agent looks up the figures and filings, then writes a short note.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2 text-[15px] max-[379px]:text-sm sm:mt-8 sm:gap-3 sm:text-base">
                <Link href="/app" className={`${bigButton} px-4 py-3.5 max-[379px]:px-3.5 sm:px-6`}>
                  Launch the agent
                  <ArrowRight aria-hidden="true" className="size-[18px]" />
                </Link>
                <a href="#watch" className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-background/70 px-4 py-3.5 max-[379px]:px-3.5 sm:px-6 transition-colors hover:border-faint">
                  Watch it think
                  <ArrowDown aria-hidden="true" className="size-[18px]" />
                </a>
              </div>
            </div>
            <div className="hero-land">
              <div className="hero-caption">
                <h2 className="headline max-w-[12ch] text-balance text-4xl leading-none [text-shadow:0_0_28px_#080806] sm:text-6xl">Every ridge is a real share price</h2>
                <p className="mt-4 max-w-[36ch] text-pretty text-muted [text-shadow:0_0_12px_#080806] sm:text-lg">Each one is a company&apos;s last two years, from the same data the agent uses.</p>
              </div>
              {run && <MiniRun ticker={featured.ticker} run={withoutOutputs(run)} />}
            </div>
          </main>
          <div className="relative">
            <TickerTape quotes={tape} day={date} />
          </div>
      </div>
      </div>

      <section aria-labelledby="ask-title" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
        <h2 id="ask-title" className="headline mb-8 text-4xl sm:text-5xl">Ask anything</h2>
        <TypedAsk questions={EXAMPLES.map((example) => example.question)} />
      </section>

      {/* Each <Suspense> wakes up on its own, so the browser never has to do it all at once. */}
      {run && (
        <Suspense>
          <HowItWorks
            figures={{ title: `${featured.name}, ${latest?.year}`, source: `Yahoo Finance via yfinance, as of ${date}`, rows }}
            run={withoutOutputs(run)}
          />
        </Suspense>
      )}
      {run && (
        <Suspense>
          <WatchRun ticker={featured.ticker} run={run} />
        </Suspense>
      )}
      <Suspense>
        <Proof date={date} />
      </Suspense>
      <Suspense>
        <Features search={search} overview={overview} dcf={dcf} run={run} latest={latest} />
      </Suspense>

      <section aria-labelledby="built-title" className="mx-auto max-w-7xl border-t border-line px-5 py-20 sm:px-8">
        <h2 id="built-title" className="text-balance text-2xl font-semibold tracking-tight">Designed and built by Ayush Nair</h2>
        <p className="mt-3 max-w-[62ch] text-pretty text-muted">
          Next.js and Tailwind on Vercel, Gemini through the Vercel AI SDK, Postgres on Neon, and a tested Python data pipeline.
        </p>
        <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
          {[["Portfolio", PORTFOLIO], ["GitHub", GITHUB], ["LinkedIn", LINKEDIN]].map(([name, address]) => (
            <li key={name}>
              <a href={address} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-accent underline-offset-4 hover:underline">
                {name}
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="start-title" className="relative overflow-clip">
        <DitherRidges hills={hills} className="absolute inset-x-0 bottom-0 h-3/5 w-full" />
        <div className="relative mx-auto max-w-7xl px-5 pb-56 pt-24 text-center sm:px-8 sm:pb-72 lg:pt-32">
          <h2 id="start-title" className="headline text-balance text-5xl [text-shadow:0_0_28px_#080806] sm:text-7xl">Pick a company. Ask a question.</h2>
          <Link href="/app" className={`${bigButton} mt-10 px-9 py-5 text-lg sm:text-xl`}>
            Launch the agent
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-8 gap-y-3 px-5 py-6 text-sm text-muted sm:px-8">
          <p>Educational project. Not investment advice. Prices as of {day}.</p>
          <nav aria-label="More" className="flex gap-6">
            <Link href="/app/methodology" className="transition-colors hover:text-foreground">Methodology</Link>
            <Link href="/app/evals" className="transition-colors hover:text-foreground">Evals</Link>
            <a href={GITHUB} className="transition-colors hover:text-foreground">GitHub</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

// Everything the tools returned is only needed in the full replay. Leaving it out
// elsewhere keeps the page light.
const withoutOutputs = (run: SavedRun): SavedRun => ({
  ...run,
  steps: run.steps.map((step) => ({ id: step.id, tool: step.tool, input: step.input, summary: step.summary, ms: step.ms, links: step.links })),
});
