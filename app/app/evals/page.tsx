import type { Metadata } from "next";
import { Note } from "@/components/Note";
import evalResults from "@/data/eval_results.json";
import { niceDate } from "@/lib/format";

// Test results page ("/app/evals"). evals/run_evals.py writes the JSON file that
// this page reads. Failures are shown as openly as passes.

export const metadata: Metadata = { title: "Evals" };

type Result = {
  id: string;
  category: string;
  ticker: string;
  question: string;
  correct?: string[]; // what a right answer must say. Runs before 23 December 2026 don't have it
  passed: boolean;
  checks: { name: string; passed: boolean; detail: string }[];
  tools: string[];
  seconds: number;
  backup: boolean;
  rewritten?: boolean; // the safety check found a wrong number and had it rewritten
  answer: string;
};

const { run_at: runAt, results } = evalResults as { run_at: string | null; results: Result[] };

// The first sentence or two of an answer, without headings and sources.
function opening(answer: string) {
  const text = answer
    .replace(/^#+ .*$/gm, "")
    .replace(/\s*\(Source: [^()]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 150 ? `${text.slice(0, 150).replace(/\s\S*$/, "")}...` : text;
}

function PassFail({ passed }: { passed: boolean }) {
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-xs ${
        passed ? "border-line text-muted" : "border-accent bg-accent font-semibold text-black"
      }`}
    >
      {passed ? "✓ Pass" : "✗ Fail"}
    </span>
  );
}

export default function EvalsPage() {
  if (!runAt) return <p>No evals have been run yet.</p>;

  const passed = results.filter((result) => result.passed).length;
  const rewritten = results.filter((result) => result.rewritten).length;
  // How many answers passed each kind of check.
  const checkNames = [...new Set(results.flatMap((r) => r.checks.map((c) => c.name)))];
  const totals = checkNames.map((name) => {
    const marks = results.flatMap((r) => r.checks.filter((c) => c.name === name));
    return { name, passed: marks.filter((c) => c.passed).length, total: marks.length };
  });

  return (
    <>
      <h1 className="text-4xl font-semibold tracking-tight">Evals</h1>
      <section className="mt-8 grid items-end gap-x-16 gap-y-10 lg:grid-cols-[auto_1fr]">
        <p className="font-mono text-7xl font-medium leading-none tracking-tighter sm:text-9xl">
          {passed}
          <span className="text-muted">/{results.length}</span>
        </p>
        <div className="max-w-[60ch] text-muted">
          <p>
            The agent is asked {results.length} questions, including some it should refuse or can&apos;t
            answer. Code marks each answer against the database, and one failed check fails the whole
            answer.
          </p>
          <p className="mt-3 text-sm">
            Last run on {niceDate(new Date(runAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }))}. The
            site&apos;s own number check had {rewritten} of these notes rewritten before showing them.
          </p>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-lg font-semibold tracking-tight">By check</h2>
        <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
          {totals.map((check) => (
            <div key={check.name} className="flex flex-col-reverse justify-end">
              <dt className="mt-0.5 text-sm text-muted">{check.name}</dt>
              <dd className={`font-mono text-xl ${check.passed < check.total ? "text-accent" : ""}`}>
                {check.passed}/{check.total}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-14">
        <h2 className="text-lg font-semibold tracking-tight">Every question</h2>
        {/* A normal table on a computer. On a phone each row becomes a block. */}
        <table className="mt-4 block w-full text-left text-sm md:table">
          <thead className="hidden text-xs text-muted md:table-header-group">
            <tr className="border-b border-line">
              <th scope="col" className="w-24 py-2 pr-4 font-normal">Result</th>
              <th scope="col" className="w-1/4 py-2 pr-6 font-normal">Question</th>
              <th scope="col" className="w-1/4 py-2 pr-6 font-normal">A right answer</th>
              <th scope="col" className="py-2 font-normal">What the agent said</th>
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {results.map((result) => {
              const failed = result.checks.filter((check) => !check.passed);
              return (
                <tr key={result.id} className="block border-b border-line py-4 align-top md:table-row">
                  <td className="block md:table-cell md:py-4 md:pr-4">
                    <PassFail passed={result.passed} />
                  </td>
                  <th scope="row" className="mt-2 block font-normal md:table-cell md:py-4 md:pr-6">
                    <span className="text-[15px] leading-6">{result.question}</span>
                    <span className="mt-1 block text-xs text-muted">{result.category}</span>
                  </th>
                  <td className="mt-3 block md:table-cell md:py-4 md:pr-6">
                    <span className="text-xs text-muted md:hidden">A right answer</span>
                    {result.correct ? (
                      <ul className="space-y-1 font-mono text-xs leading-5">
                        {result.correct.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted">Not recorded in this run</p>
                    )}
                  </td>
                  <td className="mt-3 block md:table-cell md:py-4">
                    {failed.map((check) => (
                      <p key={check.name} className="mb-2 border-l-2 border-accent pl-3 text-xs leading-5">
                        {check.name}: {check.detail}
                      </p>
                    ))}
                    <details className="group">
                      <summary className="cursor-pointer list-none leading-6 text-muted">
                        <span className="group-open:hidden">{opening(result.answer) || "No answer."} </span>
                        <span className="whitespace-nowrap text-foreground underline underline-offset-4 hover:text-accent">
                          <span className="group-open:hidden">Full answer</span>
                          <span className="hidden group-open:inline">Close</span>
                        </span>
                      </summary>
                      <Note run={{ answer: result.answer, steps: [] }} />
                      <p className="mt-6 font-mono text-xs leading-5 text-muted">
                        Tools: {result.tools.join(", ") || "none"}
                        <br />
                        Time: {result.seconds}s{result.backup && ", backup model"}
                        {result.rewritten && ", rewritten after the number check"}
                      </p>
                    </details>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}
