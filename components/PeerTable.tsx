import { niceDate } from "@/lib/format";
import type { comparePeers } from "@/lib/tools";

// The peer comparison table. It shows exactly what the agent's compare_peers
// tool returns, so the table and the note can't disagree.

type PeerData = Exclude<Awaited<ReturnType<typeof comparePeers>>, { error: string }>;

const COLUMNS = {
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
  lender: [
    ["pe", "P/E"],
    ["pb", "P/B"],
    ["net_interest_margin", "Net interest margin"],
    ["roa", "ROA"],
    ["roe", "ROE"],
    ["equity_to_assets", "Equity/assets"],
    ["loan_growth", "Loan growth"],
  ],
};

export function PeerTable({ data }: { data: PeerData }) {
  const columns = COLUMNS[data.kind];
  const rows = [
    { ...data.company, style: "text-foreground font-semibold" },
    ...data.peers.map((peer) => ({ ...peer, style: "" })),
    { name: "Peer median", ...data.peer_medians, style: "text-foreground border-t-2" },
  ] as (Record<string, string> & { name: string; style: string })[];

  return (
    <section id="peers" className="mt-12 break-inside-avoid">
      <h2 className="text-lg font-semibold tracking-tight">Compared with peers</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-right text-sm tabular-nums text-muted print:text-[10px]">
          <thead>
            <tr className="border-b border-line align-bottom text-xs">
              <th scope="col" className="py-2 pr-4 text-left font-normal">
                Company
              </th>
              {columns.map(([key, label]) => (
                <th key={key} scope="col" className="py-2 pl-4 font-normal">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className={`border-b border-line ${row.style}`}>
                <th scope="row" className="py-2 pr-4 text-left [font-weight:inherit]">
                  {row.name}
                </th>
                {columns.map(([key]) => (
                  <td key={key} className="whitespace-nowrap py-2 pl-4 font-mono text-[13px] print:text-[9px]">
                    {row[key] === "not available" ? "n/a" : row[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted">
        Ratios are for the latest full year. Source: {data.source}, as of {niceDate(data.as_of)}.
      </p>
    </section>
  );
}
