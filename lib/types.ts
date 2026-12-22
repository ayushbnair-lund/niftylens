// Shapes shared by the agent endpoint and the research page.

// One line in the live timeline.
export type Step = {
  id: string;
  tool: string;
  input: string;
  summary?: string; // filled in when the tool answers
  ms?: number;
};

// The messages the endpoint streams to the page, one JSON object per line.
export type AgentEvent =
  | { type: "step"; step: Step }
  | { type: "result"; id: string; summary: string; ms: number }
  | { type: "text"; text: string }
  | { type: "restart" } // switching to the backup model: clear and start again
  | { type: "done"; date: string; reused: boolean }
  | { type: "error"; message: string };

// A finished run, as saved in the agent_runs table.
export type SavedRun = {
  question: string;
  steps: Step[];
  answer: string;
  date: string;
};
