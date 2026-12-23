import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExampleQuestions } from "@/components/ExampleQuestions";
import { HeroRun } from "@/components/HeroRun";
import evalResults from "@/data/eval_results.json";
import { getDataStatus } from "@/lib/companies";
import { EXAMPLES } from "@/lib/examples";
import { GITHUB } from "@/lib/links";
import { getExample } from "@/lib/runs";

async function SavedRun() {
  await connection(); // read the database on each visit, not when the site is built
  const [first] = EXAMPLES;
  const run = await getExample(first.ticker, first.question);
  return run ? <HeroRun ticker={first.ticker} run={run} /> : null;
}

// What the site covers and how well the agent did in its tests.
async function Stats() {
  await connection();
  const status = await getDataStatus();
  const { results } = evalResults;
  const stats = [
    [String(status.companies), "Nifty 50 companies"],
    [String(status.documents), "earnings calls and annual reports searched"],
    [`${results.filter((result) => result.passed).length}/${results.length}`, "test questions passed"],
    [status.date.replace(/ \d{4}$/, ""), "latest prices"],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-8 border-y border-line py-8 md:grid-cols-4">
      {stats.map(([value, label]) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="mt-1 text-sm text-muted">{label}</dt>
          <dd className="font-mono text-2xl font-medium tracking-tight sm:text-3xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// The front page ("/"). Stage 5 of UI_SPEC.md replaces it with the full landing page.
export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex h-16 items-center justify-between">
        <span className="font-display text-xl font-extrabold tracking-tight">NiftyLens</span>
        <Link href="/app" className="rounded-full border border-line-strong px-4 py-2 text-sm transition-colors hover:border-faint">
          Launch the agent
        </Link>
      </header>
      <main id="main" className="pb-16 pt-10 lg:pt-20">
        <section className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
          <div>
            <h1 className="text-balance text-5xl leading-[0.98] sm:text-6xl">
              Equity research, done by an agent. Every number sourced.
            </h1>
            <p className="mt-6 max-w-[46ch] text-pretty text-lg leading-7 text-muted">
              Ask about a Nifty 50 company. The agent looks up the figures and writes a short note.
            </p>
            <Link href="/app" className="mt-8 inline-block rounded-full bg-accent px-6 py-3.5 font-semibold text-black transition hover:brightness-110 active:scale-[0.98]">
              Launch the agent
            </Link>
          </div>
          <Suspense fallback={<div className="min-h-[31rem] sm:min-h-[25rem]" />}>
            <SavedRun />
          </Suspense>
        </section>
        <section className="mt-16">
          <h2 className="mb-4 font-medium">Try a question</h2>
          <ExampleQuestions />
        </section>
        <section aria-label="Coverage" className="mt-16">
          <Suspense fallback={<div className="min-h-36" />}>
            <Stats />
          </Suspense>
        </section>
      </main>
      <footer className="flex flex-wrap justify-between gap-x-8 gap-y-3 border-t border-line py-6 text-sm text-muted">
        <p>Educational project. Not investment advice.</p>
        <nav aria-label="More" className="flex gap-6">
          <Link href="/app/methodology" className="transition-colors hover:text-foreground">Methodology</Link>
          <Link href="/app/evals" className="transition-colors hover:text-foreground">Evals</Link>
          <a href={GITHUB} className="transition-colors hover:text-foreground">GitHub</a>
        </nav>
      </footer>
    </div>
  );
}
