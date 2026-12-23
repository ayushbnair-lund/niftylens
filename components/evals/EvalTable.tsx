"use client"; // filters, and opens a row

import { Check, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState } from "react";
import { AgentTimeline } from "@/components/shared/AgentTimeline";
import { Note } from "@/components/shared/Note";
import { CITATION } from "@/lib/browser/sources";
import type { EvalResult } from "@/lib/data/evals";

// Every test question. Clicking a row opens everything the agent did to answer it.

// The first sentence or two of an answer, without headings and sources.
function opening(answer: string) {
  const text = answer.replace(/^#+ .*$/gm, "").replace(/^\s*[*-] /gm, "").replace(new RegExp(`\\s*${CITATION}`, "g"), "").replace(/\s+/g, " ").trim();
  return text.length > 130 ? `${text.slice(0, 130).replace(/\s\S*$/, "")}…` : text;
}

function PassFail({ passed }: { passed: boolean }) {
  const Icon = passed ? Check : X;
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${passed ? "text-up" : "text-down-text"}`}>
      <Icon aria-hidden="true" strokeWidth={2.5} className="size-4" />
      {passed ? "Pass" : "Fail"}
    </span>
  );
}

export function EvalTable({ results }: { results: EvalResult[] }) {
  const [mark, setMark] = useState<"all" | "pass" | "fail">("all");
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState<EvalResult | null>(null);
  const categories = [...new Set(results.map((result) => result.category))];
  const shown = results
    .filter((result) => mark === "all" || result.passed === (mark === "pass"))
    .filter((result) => !category || result.category === category);
  const count = { all: results.length, pass: results.filter((r) => r.passed).length, fail: results.filter((r) => !r.passed).length };

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div role="group" aria-label="Result" className="flex rounded-full border border-line-strong p-1 text-sm">
          {([["all", "All"], ["pass", "Passed"], ["fail", "Failed"]] as const).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={mark === key} onClick={() => setMark(key)} className="rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-foreground aria-pressed:bg-surface-2 aria-pressed:text-foreground">
              {label} <span className="font-mono text-xs text-faint">{count[key]}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label="Kind of question" className="flex max-w-full gap-2 overflow-x-auto">
          {categories.map((name) => (
            <button key={name} type="button" aria-pressed={category === name} onClick={() => setCategory(category === name ? "" : name)} className="shrink-0 rounded-full border border-line px-3 py-1 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-foreground aria-pressed:border-foreground aria-pressed:text-foreground">
              {name}
            </button>
          ))}
        </div>
      </div>

      {/* A normal table on a computer. On a phone each row becomes a block. */}
      <table className="mt-5 block w-full text-left text-sm lg:table">
        <thead className="hidden text-xs text-muted lg:table-header-group">
          <tr className="border-b border-line-strong">
            <th scope="col" className="w-20 py-2 pr-4 font-normal">Result</th>
            <th scope="col" className="w-[26%] py-2 pr-6 font-normal">Question</th>
            <th scope="col" className="w-[24%] py-2 pr-6 font-normal">A right answer</th>
            <th scope="col" className="py-2 pr-6 font-normal">What the agent said</th>
            <th scope="col" className="w-20 py-2 text-right font-normal">Lookups</th>
          </tr>
        </thead>
        <tbody className="block lg:table-row-group">
          {shown.map((result) => (
            <tr key={result.id} className="relative block border-b border-line py-4 align-top transition-colors hover:bg-raise lg:table-row">
              <td className="block lg:table-cell lg:py-3.5 lg:pr-4"><PassFail passed={result.passed} /></td>
              <th scope="row" className="mt-1.5 block font-normal lg:table-cell lg:py-3.5 lg:pr-6">
                {/* The button covers the whole row. */}
                <button type="button" onClick={() => setOpen(result)} className="text-pretty text-left text-[15px] leading-6 after:absolute after:inset-0">{result.question}</button>
              </th>
              <td className="mt-2 block font-mono text-xs leading-5 text-muted lg:table-cell lg:py-3.5 lg:pr-6">
                {result.correct?.map((line) => <span key={line} className="block">{line}</span>) ?? "Not recorded in this run"}
              </td>
              <td className="mt-2 block leading-6 text-muted lg:table-cell lg:py-3.5 lg:pr-6">
                {result.checks.filter((check) => !check.passed).map((check) => (
                  <span key={check.name} className="mb-1 block text-down-text">{check.name}: {check.detail}</span>
                ))}
                {opening(result.answer) || "No answer."}
              </td>
              <td className="hidden text-right font-mono lg:table-cell lg:py-3.5">{result.tools.length}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 && (
        <p className="py-8 text-muted">
          {mark === "fail" && !category ? "Nothing failed in this run." : "No questions match these filters."}
        </p>
      )}

      <Dialog.Root open={open !== null} onOpenChange={(on) => !on && setOpen(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 w-full max-w-2xl overflow-y-auto border-l border-line-strong bg-background p-5 focus:outline-none sm:p-8">
            {open && (
              <>
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <PassFail passed={open.passed} />
                    <Dialog.Title className="mt-1.5 text-balance text-xl font-semibold leading-7 tracking-tight">{open.question}</Dialog.Title>
                    <p className="mt-1 text-sm text-muted">{open.category}</p>
                  </div>
                  <Dialog.Close aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-full border border-line-strong text-muted transition-colors hover:border-faint hover:text-foreground">
                    <X aria-hidden="true" className="size-[18px]" />
                  </Dialog.Close>
                </div>
                <h3 className="mt-7 font-semibold">Checks</h3>
                <ul className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                  {open.checks.map((check) => (
                    <li key={check.name} className={`flex gap-2 ${check.passed ? "" : "sm:col-span-2"}`}>
                      {check.passed ? <Check aria-label="Passed" strokeWidth={2.5} className="mt-0.5 size-4 shrink-0 text-up" /> : <X aria-label="Failed" strokeWidth={2.5} className="mt-0.5 size-4 shrink-0 text-down-text" />}
                      <span>
                        {check.name}
                        {check.detail && <span className="block text-muted">{check.detail}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
                {open.correct && (
                  <>
                    <h3 className="mt-7 font-semibold">A right answer</h3>
                    <ul className="mt-2 space-y-1 font-mono text-[13px] leading-5 text-muted">
                      {open.correct.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                  </>
                )}
                <h3 className="mt-7 font-semibold">What the agent did</h3>
                <div className="mt-3">
                  {open.steps ? (
                    <AgentTimeline steps={open.steps} ms={open.seconds * 1000} />
                  ) : (
                    <p className="font-mono text-[13px] leading-6 text-muted">
                      {open.tools.join(", ") || "No lookups"}. {open.seconds}s
                    </p>
                  )}
                  {(open.backup || open.rewritten) && (
                    <p className="mt-2 text-sm text-muted">
                      {open.backup && "The backup model answered. "}
                      {open.rewritten && "The number check had the note rewritten once."}
                    </p>
                  )}
                </div>
                <h3 className="mb-3 mt-7 font-semibold">What it wrote</h3>
                {open.answer ? <Note answer={open.answer} steps={open.steps ?? []} small /> : <p className="text-muted">No answer.</p>}
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
