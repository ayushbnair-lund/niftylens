import { tool } from "ai";
import { z } from "zod";
import { getDb } from "@/lib/data/db";
import type { Kind } from "@/lib/kinds";
import { type Columns, SOURCE, cleanTicker, notFound, tickerInput } from "./shared";
import { type Maybe, percent, times, times2, versus } from "./text";

// One company against its peers. The largest companies have hand-picked ones. For the rest,
// the pipeline finds companies in the same industry and of a similar size.

const MIN_PEERS = 3; // same rule as the pipeline: fewer is too few to compare

function median(values: Maybe[]) {
  const sorted = values.filter((v) => v != null).sort((a, b) => a - b);
  if (sorted.length < MIN_PEERS) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// What compare_peers shows for each company, and how to write each number.
const PEER_METRICS: Record<Kind, Columns> = {
  company: {
    pe: ["pe", times],
    ev_ebitda: ["ev_ebitda", times],
    pb: ["pb", times],
    revenue_growth: ["revenue_growth", percent],
    ebitda_margin: ["ebitda_margin", percent],
    net_margin: ["net_margin", percent],
    roe: ["roe", percent],
    roce: ["roce", percent],
    debt_to_equity: ["debt_to_equity", times2],
  },
  bank: {
    pe: ["pe", times],
    pb: ["pb", times],
    net_interest_margin: ["nim", percent],
    roa: ["roa", percent],
    roe: ["roe", percent],
    equity_to_assets: ["equity_to_assets", percent],
    net_interest_income_growth: ["nii_growth", percent],
    loan_growth: ["loan_growth", percent],
  },
  nbfc: {
    pe: ["pe", times],
    pb: ["pb", times],
    total_income_growth: ["revenue_growth", percent],
    net_interest_margin: ["nim", percent],
    roa: ["roa", percent],
    roe: ["roe", percent],
    equity_to_assets: ["equity_to_assets", percent],
    debt_to_equity: ["debt_to_equity", times2],
  },
  insurer: {
    pe: ["pe", times],
    pb: ["pb", times],
    total_income_growth: ["revenue_growth", percent],
    net_margin: ["net_margin", percent],
    claims_to_income: ["claims_to_income", percent],
    roe: ["roe", percent],
    equity_to_assets: ["equity_to_assets", percent],
  },
};

// Used by the compare_peers tool and by the table on the research page.
export async function comparePeers(input: string) {
  const ticker = cleanTicker(input);
  const rows = await getDb()`
    with members as (
      select ticker, unnest(array_prepend(ticker, peer_group)) as member
      from companies where ticker = ${ticker} and covered
    )
    select c.ticker, c.name, c.kind, s.as_of::text as day, s.pe, s.ev_ebitda, s.pb, r.*
    from members m
    join companies c on c.ticker = m.member
    join lateral (
      select * from snapshots where ticker = m.member order by as_of desc limit 1
    ) s on true
    join lateral (
      select * from ratios where ticker = m.member order by fiscal_year desc limit 1
    ) r on true`;
  const company = rows.find((row) => row.ticker === ticker);
  if (!company || rows.length === 1) return notFound(ticker, "peer comparison");
  const peers = rows.filter((row) => row !== company);

  const kind = company.kind as Kind;
  const metrics = Object.entries(PEER_METRICS[kind]);
  const medians = Object.fromEntries(
    metrics.map(([, [column]]) => [column, median(peers.map((peer) => peer[column]))]),
  );
  const asText = (row: Record<string, Maybe>): Record<string, string> =>
    Object.fromEntries(metrics.map(([name, [column, write]]) => [name, write(row[column])]));

  return {
    kind,
    company: { name: company.name, year: `FY${company.fiscal_year}`, ...asText(company) },
    peers: peers.map((peer) => ({
      name: peer.name,
      year: `FY${peer.fiscal_year}`,
      ...asText(peer),
    })),
    peer_medians: asText(medians),
    company_vs_peer_median: {
      pe: versus(company.pe, medians.pe),
      ...(kind === "company" ? { ev_ebitda: versus(company.ev_ebitda, medians.ev_ebitda) } : {}),
      pb: versus(company.pb, medians.pb),
    },
    source: SOURCE,
    as_of: company.day,
  };
}

export const compare_peers = tool({
  description:
    "Compares one company with its peers: latest multiples and ratios for each, the peer medians, and how far the company's multiples are from those medians. Use this for 'expensive vs peers' questions.",
  inputSchema: z.object({ ticker: tickerInput }),
  execute: ({ ticker }) => comparePeers(ticker),
});
