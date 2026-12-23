"use client"; // runs in the browser, because it updates live

import { useEffect, useRef, useState } from "react";
import { PrintButton } from "@/components/PrintButton";
import { Note } from "@/components/Note";
import { Timeline } from "@/components/Timeline";
import { niceDate, simplify } from "@/lib/format";
import { replay } from "@/lib/replay";
import type { AgentEvent, SavedRun, Step } from "@/lib/types";

// The question box, the live timeline of agent steps, and the finished note.

type Run = {
  question: string;
  steps: Step[];
  answer: string;
  date?: string; // set once the note is finished
  label?: string; // e.g. "Saved example"
  notice?: string;
};

// Ideas to start with. Clicking one only fills the box, because asking uses up
// one of the day's questions.
const IDEAS = {
  company: [
    "Is it expensive vs peers?",
    "How have margins changed, and what did management say about it?",
    "What growth does today's price need?",
  ],
  lender: [
    "Is it expensive vs other lenders?",
    "How are its bad loans changing?",
    "Why did net interest margin change?",
  ],
};

export function ResearchAgent({
  ticker,
  kind,
  asked,
  example,
}: {
  ticker: string;
  kind: "company" | "lender";
  asked?: string; // a question from the web address: /research/TITAN.NS?q=...
  example?: SavedRun;
}) {
  // A question in the web address is asked straight away, unless a saved example
  // already answers it.
  const answered = !asked || (example && simplify(example.question) === simplify(asked));
  const [question, setQuestion] = useState(asked ?? "");
  const [run, setRun] = useState<Run | null>(
    example && answered ? { ...example, label: "Saved example" } : null,
  );
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const started = useRef(false);
  const left = useRef(false); // true once you leave the page, to stop a replay
  useEffect(() => {
    left.current = false;
    if (!answered && !started.current) {
      started.current = true;
      ask(asked ?? "");
    }
    return () => {
      left.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the page opens
  }, []);

  // Shows how a finished note was made, without using the AI.
  async function watchAgain() {
    if (!run || working) return;
    const finished = run;
    setWorking(true);
    await replay(
      finished,
      (steps, answer) => setRun({ ...finished, steps, answer }),
      () => left.current,
    );
    setWorking(false);
  }

  // Applies one message from the agent to what's on screen.
  function apply(event: AgentEvent) {
    if (event.type === "error") {
      setError(event.message);
      return;
    }
    setRun((old) => {
      if (!old) return old;
      switch (event.type) {
        case "step": // text written before a lookup isn't part of the note
          return { ...old, answer: "", steps: [...old.steps, event.step] };
        case "result":
          return {
            ...old,
            steps: old.steps.map((step) =>
              step.id === event.id
                ? { ...step, summary: event.summary, ms: event.ms, links: event.links }
                : step,
            ),
          };
        case "text":
          return { ...old, answer: old.answer + event.text };
        case "check":
          return {
            ...old,
            answer: event.rewrite ? "" : old.answer,
            steps: [...old.steps, event.step],
          };
        case "restart":
          return {
            ...old,
            steps: [],
            answer: "",
            notice: "The main AI model couldn't finish, so a backup model is answering.",
          };
        case "done":
          return {
            ...old,
            date: event.date,
            label: event.reused ? "Asked earlier today, so this is the saved answer" : undefined,
            notice: event.saved ? "Saved to your notes." : old.notice,
          };
      }
    });
  }

  async function ask(typed: string) {
    const text = typed.trim();
    if (!text || working) return;
    // Keeps the question in the web address, so the page can be shared.
    window.history.replaceState(null, "", `?q=${encodeURIComponent(text)}`);
    const before = run;
    setWorking(true);
    setError("");
    setRun({ question: text, steps: [], answer: "" });
    // Brings the live timeline into view, once it's on the page.
    requestAnimationFrame(() => document.getElementById("note")?.scrollIntoView());

    let finished = false;
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticker, question: text }),
      });
      if (!response.ok || !response.body) {
        const refusal = await response.json().catch(() => null);
        setError(refusal?.error ?? "Something went wrong. Please try again.");
        setRun(before); // put back whatever was on screen
        return;
      }

      // Messages arrive one per line, but a line can be split between two
      // deliveries, so keep any unfinished end for next time.
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let unfinished = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (unfinished + value).split("\n");
        unfinished = lines.pop() ?? "";
        for (const line of lines) {
          const event = JSON.parse(line) as AgentEvent;
          if (event.type === "done" || event.type === "error") finished = true;
          apply(event);
        }
      }
      if (!finished) throw new Error();
    } catch {
      setError("The connection was lost. Please try again.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <>
      <form
        id="ask"
        className="mt-10 scroll-mt-6 print:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          ask(question);
        }}
      >
        <label htmlFor="question" className="text-lg font-semibold tracking-tight">
          Ask a question
        </label>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={300}
            placeholder="For example: is it expensive vs peers?"
            autoComplete="off"
            className="min-w-0 flex-1 border border-line bg-surface px-4 py-3 transition-colors placeholder:text-muted hover:border-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={working || !question.trim()}
            className="bg-accent px-6 py-3 font-semibold text-black transition hover:brightness-110 active:translate-y-px disabled:cursor-not-allowed disabled:bg-line disabled:text-muted"
          >
            {working ? "Working..." : "Ask"}
          </button>
        </div>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {IDEAS[kind].map((idea) => (
            <li key={idea}>
              <button
                type="button"
                onClick={() => {
                  setQuestion(idea);
                  document.getElementById("question")?.focus();
                }}
                className="border border-line px-3 py-1.5 text-left text-muted transition-colors hover:border-muted hover:text-foreground"
              >
                {idea}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          3 new questions a day. Questions are saved and sent to Google&apos;s Gemini, so
          please don&apos;t include personal information.
        </p>
      </form>

      {error && (
        <p role="alert" className="mt-6 border border-accent px-4 py-3 text-sm print:hidden">
          {error}
        </p>
      )}

      {run && (
        <section id="note" className="mt-10">
          <p className="text-xl font-semibold tracking-tight">{run.question}</p>
          {run.label && (
            <p className="mt-1 text-sm text-muted">
              {run.label}
              {run.date && `, written ${niceDate(run.date)}`}
            </p>
          )}
          {run.notice && <p className="mt-1 text-sm text-muted">{run.notice}</p>}

          <Timeline
            steps={run.steps}
            working={working}
            writing={run.answer !== ""}
            action={
              run.date && (
                <button
                  type="button"
                  onClick={watchAgain}
                  className="text-foreground underline underline-offset-4 transition-colors hover:text-accent"
                >
                  Replay
                </button>
              )
            }
          />

          {run.answer && <Note run={run} />}

          {run.date && !working && <PrintButton />}
        </section>
      )}
    </>
  );
}
