"use client"; // sorts when you click a heading

import { useState } from "react";
import { niceDate } from "@/lib/format";
import type { comparePeers } from "@/lib/agent/tools";
import type { Kind } from "@/lib/kinds";

// The peer comparison table. It shows exactly what the agent's compare_peers tool
// returns, so the table and the note can't disagree.

export type PeerData = Exclude<Awaited<ReturnType<typeof comparePeers>>, { error: string }>;
type Row = Record<string, string> & { name: string };

const COLUMNS: Record<Kind, [key: string, label: string][]> = {
  company: [
    ["pe", "P/E"],
    ["ev_ebitda", "EV/EBITDA"],
    ["pb", "P/B"],
    ["revenue_growth", "Revenue growth"],
    ["ebitda_margin", "EBITDA margin"],
    ["roe", "ROE"],
    ["roce", "ROCE"],
    ["debt_to_equity", "Debt/equity"],
  ],
  bank: [
    ["pe", "P/E"],
    ["pb", "P/B"],
    ["net_interest_margin", "Net interest margin"],
    ["roa", "ROA"],
    ["roe", "ROE"],
    ["equity_to_assets", "Equity/assets"],
    ["loan_growth", "Loan growth"],
  ],
  nbfc: [
    ["pe", "P/E"],
    ["pb", "P/B"],
    ["total_income_growth", "Income growth"],
    ["net_interest_margin", "Net interest margin"],
    ["roa", "ROA"],
    ["roe", "ROE"],
    ["debt_to_equity", "Debt/equity"],
  ],
  insurer: [
    ["pe", "P/E"],
    ["pb", "P/B"],
    ["total_income_growth", "Income growth"],
    ["net_margin", "Net margin"],
    ["claims_to_income", "Claims/income"],
    ["roe", "ROE"],
    ["equity_to_assets", "Equity/assets"],
  ],
};

const MISSING = "not available";
// "1,234.5x" becomes 1234.5, only to sort by. What is shown stays as the tool wrote it.
const number = (text: string) => (text === MISSING ? null : Number(text.replace(/[^\d.-]/g, "")));

export function PeerTable({ data }: { data: PeerData }) {
  const [sort, setSort] = useState<{ key: string; down: boolean } | null>(null);
  const columns = COLUMNS[data.kind];
  const company = data.company as unknown as Row;
  const rows = [company, ...(data.peers as unknown as Row[])];
  if (sort) {
    rows.sort((a, b) => {
      const [x, y] = [number(a[sort.key]), number(b[sort.key])];
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1; // missing goes last
      return sort.down ? y - x : x - y;
    });
  }
  const medians = data.peer_medians as Record<string, string>;
  const name = "sticky left-0 bg-background py-2.5 pr-4 text-left print:static print:bg-transparent";
  const cell = "whitespace-nowrap py-2.5 pl-4 font-mono text-[13px] print:pl-2 print:text-[9px]";
  const show = (value: string) => (value === MISSING ? "n/a" : value);

  return (
    <div className="break-inside-avoid">
      <div className="overflow-x-auto">
        <table className="w-full text-right text-sm tabular-nums print:text-[10px]">
          <thead className="text-xs text-muted">
            <tr className="border-b border-line-strong align-bottom">
              <th scope="col" className={`${name} font-normal`}>Company</th>
              {columns.map(([key, label]) => {
                const active = sort?.key === key;
                return (
                  <th key={key} scope="col" aria-sort={active ? (sort.down ? "descending" : "ascending") : undefined} className="py-2.5 pl-4 font-normal print:pl-2">
                    <button
                      type="button"
                      onClick={() => setSort({ key, down: active ? !sort.down : true })}
                      className={`text-right transition-colors hover:text-foreground ${active ? "text-foreground" : ""}`}
                    >
                      {active && <span aria-hidden="true" className="text-accent">{sort.down ? "↓ " : "↑ "}</span>}
                      {label}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const ours = row === company;
              return (
                <tr key={row.name} className={`border-b border-line ${ours ? "font-semibold" : "text-muted"}`}>
                  <th scope="row" className={`${name} [font-weight:inherit] ${ours ? "border-l-2 border-accent pl-2.5" : ""}`}>{row.name}</th>
                  {columns.map(([key]) => <td key={key} className={cell}>{show(row[key])}</td>)}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={`${name} font-normal`}>Peer median</th>
              {columns.map(([key]) => <td key={key} className={cell}>{show(medians[key])}</td>)}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted">
        Ratios are for the latest full year. Source: {data.source}, as of {niceDate(data.as_of)}.
      </p>
    </div>
  );
}
