import evalHistory from "@/data/eval_history.json";
import evalResults from "@/data/eval_results.json";
import type { Step } from "@/lib/types";

// The agent's test results. evals/run_evals.py writes both files.

export type EvalResult = {
  id: string;
  category: string;
  ticker: string;
  question: string;
  correct?: string[]; // what a right answer must say. Runs before 23 December 2026 don't have it
  passed: boolean;
  checks: { name: string; passed: boolean; detail: string }[];
  tools: string[];
  steps?: Step[]; // runs before 23 December 2026 have only the tool names
  seconds: number;
  backup: boolean;
  rewritten?: boolean; // the safety check found a wrong number and had it rewritten
  answer: string;
};

const latest = evalResults as { run_at: string; results: EvalResult[] };
export const results = latest.results;
export const passed = results.filter((result) => result.passed).length;

const indianDay = (time: string) => new Date(time).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const runDay = indianDay(latest.run_at); // "2026-12-23"

// Every full run on the live site, oldest first.
export const runs = evalHistory.map((run) => ({ day: indianDay(run.run_at), passed: run.passed, total: run.total }));
