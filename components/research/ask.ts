import type { AgentEvent, SavedRun, Step } from "@/lib/types";

// Asks the agent a question, and turns its messages into what's on screen.

// One question and its answer in the conversation.
export type Turn = {
  question: string;
  steps: Step[];
  answer: string;
  status: "working" | "done" | "failed";
  date?: string;
  ms?: number;
  share?: string; // the code in its share link
  label?: string; // e.g. "Saved example"
  notice?: string;
  problem?: { limit: boolean; message: string };
};

export const fromSaved = (run: SavedRun, label?: string): Turn => ({ ...run, status: "done", label });

// Applies one message from the agent.
export function applyEvent(turn: Turn, event: AgentEvent): Turn {
  switch (event.type) {
    case "step": // text written before a lookup isn't part of the note
      return { ...turn, answer: "", steps: [...turn.steps, event.step] };
    case "result": {
      const { summary, ms, links, output } = event;
      return {
        ...turn,
        steps: turn.steps.map((step) => (step.id === event.id ? { ...step, summary, ms, links, output } : step)),
      };
    }
    case "text":
      return { ...turn, answer: turn.answer + event.text };
    case "check":
      return { ...turn, answer: event.rewrite ? "" : turn.answer, steps: [...turn.steps, event.step] };
    case "restart":
      return { ...turn, steps: [], answer: "", notice: "The main AI model couldn't finish, so a backup model is answering." };
    case "done":
      return {
        ...turn,
        status: "done",
        date: event.date,
        ms: event.ms,
        share: event.share,
        label: event.reused ? "Asked earlier today, so this is the saved answer" : undefined,
      };
    case "error":
      return { ...turn, status: "failed", problem: { limit: false, message: event.message } };
  }
}

export async function askAgent(
  body: { ticker: string; question: string; after: string[] },
  onEvent: (event: AgentEvent) => void,
  onProblem: (problem: NonNullable<Turn["problem"]>) => void,
) {
  try {
    const response = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok || !response.body) {
      const refusal = await response.json().catch(() => null);
      onProblem({ limit: response.status === 429, message: refusal?.error ?? "Something went wrong. Please try again." });
      return;
    }
    // Messages arrive one per line, but a line can be split between two deliveries,
    // so keep any unfinished end for next time.
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let unfinished = "";
    let finished = false;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (unfinished + value).split("\n");
      unfinished = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as AgentEvent;
        if (event.type === "done" || event.type === "error") finished = true;
        onEvent(event);
      }
    }
    if (!finished) throw new Error();
  } catch {
    onProblem({ limit: false, message: "The connection was lost. Please try again." });
  }
}
