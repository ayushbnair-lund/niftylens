"use client"; // runs in the browser, because it updates live

import { useEffect, useState } from "react";
import Markdown from "react-markdown";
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

// Sources appear after every claim, so they are shown small and grey.
// Putting stars around them makes them italic, which Note styles below.
function quietSources(answer: string) {
  return answer.replace(/\((Source: [^()]*)\)/g, "*($1)*");
}

export function ResearchAgent({ ticker, example }: { ticker: string; example?: SavedRun }) {
  const [question, setQuestion] = useState("");
  const [run, setRun] = useState<Run | null>(
    example ? { ...example, label: "Saved example" } : null,
  );
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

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
              step.id === event.id ? { ...step, summary: event.summary, ms: event.ms } : step,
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
          };
      }
    });
  }

  async function ask() {
    const text = question.trim();
    if (!text || working) return;
    const before = run;
    setWorking(true);
    setError("");
    setRun({ question: text, steps: [], answer: "" });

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
        className="mt-8 print:hidden"
        onSubmit={(event) => {
          event.preventDefault();
          ask();
        }}
      >
        <label htmlFor="question" className="font-mono text-sm text-accent">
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
            className="min-w-0 flex-1 border border-line bg-transparent px-4 py-3 placeholder:text-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={working || !question.trim()}
            className="bg-accent px-6 py-3 font-semibold text-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            {working ? "Working..." : "Ask"}
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">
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
        <section className="mt-8">
          <p className="text-lg font-semibold">{run.question}</p>
          {run.label && (
            <p className="mt-1 text-sm text-muted">
              {run.label}
              {run.date && `, written ${run.date}`}
            </p>
          )}
          {run.notice && <p className="mt-1 text-sm text-muted">{run.notice}</p>}

          <Timeline steps={run.steps} working={working} writing={run.answer !== ""} />

          {run.answer && <Note answer={run.answer} />}

          {run.date && !working && (
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-6 border border-line px-4 py-2 text-sm hover:border-accent print:hidden"
            >
              Download as PDF
            </button>
          )}
        </section>
      )}
    </>
  );
}

// What the agent looked up, in order. The point is that nothing is hidden.
function Timeline({
  steps,
  working,
  writing,
}: {
  steps: Step[];
  working: boolean;
  writing: boolean;
}) {
  const waiting = steps.some((step) => step.summary === undefined);
  return (
    <div className="mt-4 border border-line px-4 py-3 font-mono text-xs print:hidden">
      <h2 className="text-muted">Agent steps</h2>
      <ol className="mt-2 space-y-2">
        {steps.map((step) => (
          <li key={step.id} className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-accent">{step.tool}</span>
            <span className="text-muted">({step.input})</span>
            <span className="basis-full sm:flex-1 sm:basis-0">{step.summary ?? "Looking up..."}</span>
            {step.ms !== undefined && (
              <span className="text-muted">{(step.ms / 1000).toFixed(1)}s</span>
            )}
          </li>
        ))}
      </ol>
      {working && !waiting && (
        <p className="mt-2" aria-live="polite">
          {steps.length === 0
            ? "Deciding what to look up"
            : writing
              ? "Writing the note"
              : "Reading the results"}
          ... <Seconds />
        </p>
      )}
    </div>
  );
}

// Counts up while you wait.
function Seconds() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((old) => old + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="text-muted">{seconds}s</span>;
}

function Note({ answer }: { answer: string }) {
  return (
    <article className="mt-6 leading-7">
      <Markdown
        components={{
          h2: ({ children }) => (
            <h2 className="mt-6 break-after-avoid font-semibold text-accent">{children}</h2>
          ),
          p: ({ children }) => <p className="mt-2">{children}</p>,
          ul: ({ children }) => <ul className="mt-2 list-disc space-y-1 pl-5">{children}</ul>,
          em: ({ children }) => <span className="text-xs text-muted">{children}</span>,
        }}
      >
        {quietSources(answer)}
      </Markdown>
    </article>
  );
}
