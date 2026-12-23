import { ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CountUp } from "@/components/landing/CountUp";
import { passed, results } from "@/lib/data/evals";

// What the site covers, and how the agent did in its tests. Any it failed are listed first.

const SHOWN = 5; // questions in the short table

export function Proof({ companies, documents, date }: { companies: number; documents: number; date: string }) {
  const tiles: [ReactNode, string][] = [
    [<CountUp key="c" value={companies} />, "Nifty 50 companies"],
    [<CountUp key="d" value={documents} />, "company documents indexed"],
    [<span key="e"><CountUp value={passed} />/{results.length}</span>, "test questions passed"],
    [date.replace(/ \d{4}$/, "").replace(/ (\w{3})\w*/, " $1"), "last data refresh"],
  ];
  // Fails first, then one question of each kind.
  const fails = results.filter((result) => !result.passed).slice(0, 2);
  const kinds = results.filter((result, index) => result.passed && results.findIndex((other) => other.passed && other.category === result.category) === index);
  const rows = [...fails, ...kinds].slice(0, SHOWN);

  return (
    <section aria-labelledby="proof-title" className="border-y border-line bg-raise">
      <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-28">
        <h2 id="proof-title" className="headline text-balance text-4xl sm:text-5xl">Tested on {results.length} real questions</h2>
        <dl className="mt-12 grid grid-cols-2 gap-y-10 lg:grid-cols-4">
          {tiles.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end border-l border-line-strong pl-5">
              <dt className="mt-2 text-sm text-muted">{label}</dt>
              <dd className="font-mono text-4xl font-medium tabular-nums tracking-tighter sm:text-5xl lg:text-6xl">{value}</dd>
            </div>
          ))}
        </dl>
        <table className="mt-16 w-full text-left">
          <caption className="sr-only">Some of the test questions</caption>
          <thead className="border-b border-line-strong text-xs text-muted">
            <tr>
              <th className="w-20 pb-2.5 font-normal">Result</th>
              <th className="pb-2.5 font-normal">Test question</th>
              <th className="hidden pb-2.5 font-normal md:table-cell">Tools it chose</th>
              <th className="hidden pb-2.5 text-right font-normal sm:table-cell">Time</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((result) => {
              const Icon = result.passed ? Check : X;
              return (
                <tr key={result.id} className="border-b border-line align-baseline">
                  <td className={`py-3.5 text-sm ${result.passed ? "text-up" : "text-down-text"}`}>
                    <Icon aria-hidden="true" strokeWidth={2.5} className="mr-1.5 inline size-4 -translate-y-px" />
                    {result.passed ? "Pass" : "Fail"}
                  </td>
                  <td className="py-3.5 pr-6 text-pretty">{result.question}</td>
                  <td className="hidden py-3.5 pr-6 font-mono text-xs leading-5 text-muted md:table-cell">{result.tools.join(", ") || "none"}</td>
                  <td className="hidden py-3.5 text-right font-mono text-sm text-muted sm:table-cell">{result.seconds.toFixed(1)}s</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Link href="/app/evals" className="mt-6 inline-flex items-center gap-1.5 text-accent underline-offset-4 hover:underline">
          See all {results.length} questions and answers
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </section>
  );
}
