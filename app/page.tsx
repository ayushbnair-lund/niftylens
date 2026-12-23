import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CompanyPicker } from "@/components/CompanyPicker";
import { HeroRun } from "@/components/HeroRun";
import evalResults from "@/data/eval_results.json";
import { getCompanies, getDataStatus } from "@/lib/companies";
import { EXAMPLES, researchLink } from "@/lib/examples";
import { getExample } from "@/lib/runs";

async function Picker() {
  await connection(); // read the database on each visit, not when the site is built
  const companies = await getCompanies();
  return <CompanyPicker companies={companies.map(({ ticker, name, sector }) => ({ ticker, name, sector }))} />;
}

async function SavedRun() {
  await connection();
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

// Home page ("/").
export default function HomePage() {
  return (
    <>
      <section className="grid gap-x-16 gap-y-12 pt-4 lg:grid-cols-2 lg:pt-10">
        <div>
          <h1 className="text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            Stock research where every number has a source
          </h1>
          <p className="mt-5 max-w-[46ch] text-pretty text-lg leading-7 text-muted">
            Ask about a Nifty 50 company. An AI agent looks up the figures and writes a short note.
          </p>
          <div className="mt-8 min-h-20">
            <Suspense fallback={<p className="text-sm text-muted">Loading companies...</p>}>
              <Picker />
            </Suspense>
          </div>
          <p className="mt-3 text-sm text-muted">
            Or{" "}
            <Link href="/companies" className="text-foreground underline underline-offset-4 hover:text-accent">
              compare all the companies in a table
            </Link>
          </p>
        </div>
        <Suspense fallback={<div className="min-h-[31rem] sm:min-h-[25rem]" />}>
          <SavedRun />
        </Suspense>
      </section>

      <section className="mt-16">
        <h2 className="text-lg font-semibold tracking-tight">Try a question</h2>
        <ul className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {EXAMPLES.map((example) => (
            <li key={example.ticker} className="bg-background">
              <Link
                href={researchLink(example.ticker, example.question)}
                className="group flex h-full flex-col justify-between gap-4 p-5 transition-colors hover:bg-surface"
              >
                <span className="text-pretty leading-6">{example.question}</span>
                <span className="flex justify-between font-mono text-xs text-muted">
                  {example.ticker.replace(".NS", "")}
                  <span aria-hidden="true" className="text-accent opacity-0 transition-opacity group-hover:opacity-100">
                    →
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Coverage" className="mt-16">
        <Suspense fallback={<div className="min-h-36" />}>
          <Stats />
        </Suspense>
      </section>
    </>
  );
}
