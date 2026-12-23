import type { ToolSet } from "ai";
import { get_financials, get_ratios } from "./accounts";
import { compare_peers } from "./peers";
import { get_price_history, get_snapshot } from "./price";
import { search_company, search_documents } from "./search";
import { get_dcf, get_valuation_range } from "./value";

// The nine tools the agent can call. Each one reads from the database and
// returns its data plus "source" and "as_of", so every number can be cited.
//
// The AI must never do maths. So numbers leave the tools as finished text, such as
// "37.1%" or "₹87,584 crore", and simple comparisons ("2.6% above") are done
// there in code. Anything missing says "not available" instead of being guessed.
//
// To add a tool: write it in one of the files in this folder, then list it here. Give
// it a one-line summary in ../summary.ts and a name in components/shared/AgentTimeline.tsx.

export { comparePeers } from "./peers"; // the pages show the same comparison

export const tools = {
  search_company,
  get_snapshot,
  get_financials,
  get_ratios,
  compare_peers,
  get_valuation_range,
  get_dcf,
  search_documents,
  get_price_history,
} satisfies ToolSet;
