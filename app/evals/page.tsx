import evalResults from "@/data/eval_results.json";

// Test results page ("/evals"). evals/run_evals.py writes the JSON file that
// this page reads. Failures are shown as openly as passes.

type Result = {
  id: string;
  category: string;
  ticker: string;
  question: string;
  passed: boolean;
  checks: { name: string; passed: boolean; detail: string }[];
  tools: string[];
  seconds: number;
  backup: boolean;
  rewritten?: boolean; // the safety check found a wrong number and had it rewritten
  answer: string;
};

const { run_at: runAt, results } = evalResults as { run_at: string | null; results: Result[] };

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
      <h1 className="text-3xl font-semibold">Evals</h1>
      <p className="mt-3 text-muted">
        The agent is asked {results.length} questions, including some it should refuse or
        can&apos;t answer. Code marks each answer against the database. One failed check
        fails the whole answer.
      </p>

      <p className="mt-8 text-5xl font-semibold">
        {passed} <span className="text-2xl text-muted">of {results.length} passed</span>
      </p>
      <p className="mt-2 text-sm text-muted">
        Run on {new Date(runAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })}. The site&apos;s own number
        check had {rewritten} of these notes rewritten before showing them.
      </p>

      <h2 className="mt-10 font-mono text-sm text-accent">By check</h2>
      <ul className="mt-3 grid gap-x-10 text-sm sm:grid-cols-2">
        {totals.map((check) => (
          <li key={check.name} className="flex justify-between border-b border-line py-2">
            <span>{check.name}</span>
            <span className="tabular-nums text-muted">
              {check.passed} of {check.total}
            </span>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 font-mono text-sm text-accent">Every question</h2>
      <ul className="mt-3 space-y-2">
        {results.map((result) => (
          <li key={result.id} className="border border-line">
            <details>
              <summary className="flex cursor-pointer items-baseline gap-4 px-4 py-3 hover:text-accent">
                <span className={`w-10 shrink-0 font-mono text-xs ${result.passed ? "text-muted" : "text-accent"}`}>
                  {result.passed ? "Pass" : "FAIL"}
                </span>
                <span className="flex-1">{result.question}</span>
                <span className="hidden text-xs text-muted sm:inline">{result.category}</span>
              </summary>
              <div className="border-t border-line px-4 py-3 text-sm">
                <ul className="space-y-1">
                  {result.checks.map((check) => (
                    <li key={check.name} className={check.passed ? "text-muted" : ""}>
                      {check.passed ? "✓" : "✗"} {check.name}
                      {check.detail && `: ${check.detail}`}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 font-mono text-xs text-muted">
                  {result.ticker} · {result.tools.join(", ") || "no tools used"} · {result.seconds}s
                  {result.backup && " · backup model"}
                  {result.rewritten && " · rewritten after the number check"}
                </p>
                <p className="mt-3 whitespace-pre-wrap border-t border-line pt-3">{result.answer}</p>
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
