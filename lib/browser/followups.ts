import type { Kind } from "@/lib/kinds";
import type { Step } from "@/lib/types";

// Three questions to ask next, chosen from what the agent hasn't looked at yet. This
// is plain code, so it doesn't use up any of the AI's daily limit.

type Idea = { question: string; needs: string; about: RegExp; only?: Kind[]; documents?: true };

const IDEAS: Idea[] = [
  { question: "What did management say about this?", needs: "search_documents", about: /management|said|say\b/i, documents: true },
  { question: "How does it compare with peers?", needs: "compare_peers", about: /peer|compare|expensive|cheap/i },
  { question: "What growth does today's price need?", needs: "get_dcf", about: /growth|dcf|priced? in/i, only: ["company"] },
  { question: "What is a fair value range for it?", needs: "get_valuation_range", about: /fair value|worth/i },
  { question: "How have margins and returns changed?", needs: "get_ratios", about: /margin|return|roe/i },
  { question: "How much debt does it have?", needs: "get_financials", about: /debt|cash/i, only: ["company", "nbfc"] },
  { question: "How fast are its loans growing?", needs: "get_financials", about: /loan/i, only: ["bank"] },
  { question: "How have its claims changed?", needs: "get_financials", about: /claim/i, only: ["insurer"] },
  { question: "How has the share price moved this year?", needs: "get_price_history", about: /share price|moved/i },
  // Always worth asking, so there are three even after a thorough run.
  { question: "What are the biggest risks?", needs: "", about: /risk/i },
  { question: "What did management say about the outlook?", needs: "", about: /outlook|plans?\b/i, documents: true },
  { question: "What would make it look cheap?", needs: "", about: /cheap/i },
  { question: "How has profit grown over the years?", needs: "", about: /profit/i },
];

// hasDocuments: only some companies have earnings calls and annual reports to search.
export function followUps(runs: { question: string; steps: Step[] }[], kind: Kind, hasDocuments: boolean) {
  const used = new Set(runs.flatMap((run) => run.steps.map((step) => step.tool)));
  const asked = runs.map((run) => run.question).join(" ");
  return IDEAS.filter((idea) => (!idea.only || idea.only.includes(kind)) && (!idea.documents || hasDocuments))
    .filter((idea) => !used.has(idea.needs) && !idea.about.test(asked))
    .slice(0, 3)
    .map((idea) => idea.question);
}
