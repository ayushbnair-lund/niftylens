import type { Metadata } from "next";
import { EvalTable } from "@/components/evals/EvalTable";
import { ScoreRing } from "@/components/evals/ScoreRing";
import { results, runDay, runs } from "@/lib/data/evals";
import { niceDate } from "@/lib/format";

// Test results page ("/app/evals"). Failures are shown as openly as passes.

export const metadata: Metadata = {
  title: "Evals",
  description: "How the NiftyLens agent did on its test questions, with every answer and every step it took.",
};

export default function EvalsPage() {
  const rewritten = results.filter((result) => result.rewritten).length;
  // How many answers passed each kind of check.
  const checks = [...new Set(results.flatMap((result) => result.checks.map((check) => check.name)))].map((name) => {
    const marks = results.flatMap((result) => result.checks.filter((check) => check.name === name));
    return { name, passed: marks.filter((check) => check.passed).length, total: marks.length };
  });

  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Evals</h1>
      <section className="mt-8 grid items-center gap-x-14 gap-y-10 md:grid-cols-[13rem_minmax(0,1fr)]">
        <ScoreRing passes={results.map((result) => result.passed)} className="mx-auto w-52" />
        <div>
          <p className="max-w-[62ch] text-pretty leading-7 text-muted">
            The agent is asked {results.length} questions, including some it should refuse or can&apos;t answer. Code marks each
            answer against the database, and one failed check fails the whole answer. Last run on {niceDate(runDay)}.
            {rewritten > 0 && ` The site's own number check had ${rewritten} of these notes rewritten first.`}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
            {checks.map((check) => (
              <div key={check.name}>
                <dd className={`font-mono ${check.passed < check.total ? "text-down-text" : ""}`}>
                  {check.passed}/{check.total}
                </dd>
                <dt className="text-[13px] text-muted">{check.name}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {runs.length > 1 && (
        <section className="mt-12">
          <h2 className="text-lg font-semibold tracking-tight">Each run so far</h2>
          <ol className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-4">
            {runs.map((run, index) => (
              <li key={index} className="w-24">
                <span className="font-mono text-sm">{run.passed}/{run.total}</span>
                <span aria-hidden="true" className="mt-1.5 flex h-24 items-end rounded bg-raise">
                  <span className="w-full rounded bg-up" style={{ height: `${(run.passed / run.total) * 100}%` }} />
                </span>
                <span className="mt-1.5 block text-xs text-muted">{niceDate(run.day).replace(/ \d{4}$/, "")}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mt-14">
        <h2 className="mb-4 text-lg font-semibold tracking-tight">Every question</h2>
        <EvalTable results={results} />
      </section>
    </>
  );
}
