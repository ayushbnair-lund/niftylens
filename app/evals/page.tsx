import evalResults from "@/data/eval_results.json";

// Test results page ("/evals"). evals/run_evals.py writes the JSON file that
// this page reads. The results table will be added with that script.
export default function EvalsPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">Evals</h1>
      <p className="mt-3 text-muted">
        How often the agent gets questions with known answers right.
      </p>
      <p className="mt-8 border border-line px-4 py-3">
        {evalResults.results.length === 0
          ? "No evals have been run yet."
          : `${evalResults.results.length} questions tested.`}
      </p>
    </>
  );
}
