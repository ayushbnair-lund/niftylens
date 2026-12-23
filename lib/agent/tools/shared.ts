import { z } from "zod";
import type { Maybe } from "./text";

// Small pieces the tools have in common.

export const SOURCE = "Yahoo Finance via yfinance";
// Not just Yahoo's figures: the DCF also rests on our own assumptions.
export const DCF_SOURCE = "NiftyLens DCF";

export const tickerInput = z.string().describe("NSE ticker, for example TITAN.NS");

// Accepts "titan", "TITAN" or "TITAN.NS".
export function cleanTicker(ticker: string) {
  return `${ticker.trim().toUpperCase().replace(/\.NS$/, "")}.NS`;
}

export function notFound(ticker: string, what = "data") {
  return { error: `No ${what} for ${ticker} in the database. Say it is not available.` };
}

// Banks and NBFCs are judged on different figures from other companies, so each
// list below comes in two versions. "lender" is a bank or NBFC.
export type Kind = "company" | "lender";
export type Columns = Record<string, [column: string, write: (value: Maybe) => string]>;
