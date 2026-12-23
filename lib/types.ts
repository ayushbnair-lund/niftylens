// Shapes used on both the server and the visitor's device.

export type Company = { ticker: string; name: string; sector: string };

// A name in the search boxes. "instead" is only there for a company we know of but can't
// show yet: a few similar ones to try. People can research the rest.
export type Listed = Company & { instead?: { ticker: string; name: string }[] };

// --- The agent endpoint and the research page

// One line in the live timeline.
export type Step = {
  id: string;
  tool: string;
  input: string;
  summary?: string; // filled in when the tool answers
  ms?: number;
  links?: DocumentLink[]; // the pages a document search found
  output?: unknown; // everything the tool returned. Missing on runs over a month old
};

export type DocumentLink = { title: string; url: string };

// The messages the endpoint streams to the page, one JSON object per line.
export type AgentEvent =
  | { type: "step"; step: Step }
  | { type: "result"; id: string; summary: string; ms: number; links?: DocumentLink[]; output?: unknown }
  | { type: "text"; text: string }
  // The safety check on the note. If rewrite is true, clear the note: a new one follows.
  | { type: "check"; step: Step; rewrite: boolean }
  | { type: "restart" } // switching to the backup model: clear and start again
  | { type: "done"; date: string; ms: number; share?: string; reused: boolean }
  | { type: "error"; message: string };

// A finished run, as saved in the agent_runs table.
export type SavedRun = {
  question: string;
  steps: Step[];
  answer: string;
  date: string;
  ms?: number; // how long the agent took
  share?: string; // the code in its share link
};
