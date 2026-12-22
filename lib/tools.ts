import type { ToolSet } from "ai";

// The tools the agent can call. Each one will read from the database and
// return its data plus "source" and "as_of", so every number can be cited.
//
// To build:
//   search_company(query)              find a ticker by name
//   get_snapshot(ticker)               price, market cap, multiples, 52-week range
//   get_financials(ticker, years)      up to 4 years of key line items
//   get_ratios(ticker)                 ratio history
//   compare_peers(ticker)              company vs peers, plus peer medians
//   get_valuation_range(ticker)        fair value range and method note
//   get_price_history(ticker, period)  prices for context and charts
export const tools: ToolSet = {};
