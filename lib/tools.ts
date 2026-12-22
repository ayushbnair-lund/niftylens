import { tool, type ToolSet } from "ai";
import { z } from "zod";
import { getDb } from "@/lib/db";

// The seven tools the agent can call. Each one reads from the database and
// returns its data plus "source" and "as_of", so every number can be cited.
//
// The AI must never do maths. So numbers leave here as finished text, such as
// "37.1%" or "₹87,584 crore", and simple comparisons ("2.6% above") are done
// here in code. Anything missing says "not available" instead of being guessed.

const SOURCE = "Yahoo Finance via yfinance";
const MISSING = "not available";
const MIN_PEERS = 3; // same rule as the pipeline: fewer is too few to compare

// --- Turning numbers into text -----------------------------------------------

type Maybe = number | null | undefined;

// Indian digit grouping: 4,23,984.
function digits(value: number, decimals: number) {
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function rupees(value: Maybe, decimals = 1) {
  if (value == null) return MISSING;
  return `${value < 0 ? "-" : ""}₹${digits(Math.abs(value), decimals)}`;
}

function crore(value: Maybe) {
  return value == null ? MISSING : `${rupees(value, 0)} crore`;
}

// Ratios are stored as decimals: 0.371 becomes "37.1%".
function percent(value: Maybe, decimals = 1) {
  return value == null ? MISSING : `${digits(value * 100, decimals)}%`;
}

function times(value: Maybe) {
  return value == null ? MISSING : `${digits(value, 1)}x`;
}

function times2(value: Maybe) {
  return value == null ? MISSING : `${digits(value, 2)}x`;
}

// A value and how it moved: "₹6,971 crore (down from ₹9,368 crore)". The AI once
// wrote "rise" for a fall, so the direction is worked out here too.
function moved(write: (value: Maybe) => string, value: Maybe, before: Maybe) {
  const now = write(value);
  if (value == null || before == null) return now;
  if (now === write(before)) return `${now} (unchanged)`;
  return `${now} (${value > before ? "up" : "down"} from ${write(before)})`;
}

// How far a value is from a benchmark: "2.6% above".
function versus(value: Maybe, benchmark: Maybe) {
  if (value == null || benchmark == null || benchmark <= 0) return MISSING;
  const gap = (value / benchmark - 1) * 100;
  return `${digits(Math.abs(gap), 1)}% ${gap >= 0 ? "above" : "below"}`;
}

function median(values: Maybe[]) {
  const sorted = values.filter((v) => v != null).sort((a, b) => a - b);
  if (sorted.length < MIN_PEERS) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// --- Shared pieces -------------------------------------------------------------

const tickerInput = z.string().describe("NSE ticker, for example TITAN.NS");

// Accepts "titan", "TITAN" or "TITAN.NS".
function cleanTicker(ticker: string) {
  return `${ticker.trim().toUpperCase().replace(/\.NS$/, "")}.NS`;
}

function notFound(ticker: string, what = "data") {
  return { error: `No ${what} for ${ticker} in the database. Say it is not available.` };
}

// What compare_peers shows for each company, and how to write each number.
const PEER_METRICS = {
  pe: times,
  ev_ebitda: times,
  pb: times,
  revenue_growth: percent,
  ebitda_margin: percent,
  net_margin: percent,
  roe: percent,
  roce: percent,
  debt_to_equity: times2,
};

const PERIODS = {
  "1m": "1 month",
  "6m": "6 months",
  "1y": "1 year",
  "3y": "3 years",
  "5y": "5 years",
};

// Used by the compare_peers tool and by the table on the research page.
export async function comparePeers(input: string) {
  const ticker = cleanTicker(input);
  const rows = await getDb()`
    with members as (
      select ticker, unnest(array_prepend(ticker, peer_group)) as member
      from companies where ticker = ${ticker} and cardinality(peer_group) > 0
    )
    select c.ticker, c.name, s.as_of::text as day, s.pe, s.ev_ebitda, s.pb, r.*
    from members m
    join companies c on c.ticker = m.member
    join lateral (
      select * from snapshots where ticker = m.member order by as_of desc limit 1
    ) s on true
    join lateral (
      select fiscal_year, revenue_growth, ebitda_margin, net_margin, roe, roce, debt_to_equity
      from ratios where ticker = m.member order by fiscal_year desc limit 1
    ) r on true`;
  const company = rows.find((row) => row.ticker === ticker);
  if (!company) return notFound(ticker, "peer comparison");
  const peers = rows.filter((row) => row !== company);

  const metrics = Object.keys(PEER_METRICS) as (keyof typeof PEER_METRICS)[];
  const medians = Object.fromEntries(
    metrics.map((m) => [m, median(peers.map((peer) => peer[m]))]),
  );
  const asText = (row: Record<string, Maybe>) =>
    Object.fromEntries(metrics.map((m) => [m, PEER_METRICS[m](row[m])]));

  return {
    company: { name: company.name, year: `FY${company.fiscal_year}`, ...asText(company) },
    peers: peers.map((peer) => ({
      name: peer.name,
      year: `FY${peer.fiscal_year}`,
      ...asText(peer),
    })),
    peer_medians: asText(medians),
    company_vs_peer_median: {
      pe: versus(company.pe, medians.pe),
      ev_ebitda: versus(company.ev_ebitda, medians.ev_ebitda),
      pb: versus(company.pb, medians.pb),
    },
    source: SOURCE,
    as_of: company.day,
  };
}

// --- The tools -------------------------------------------------------------------

export const tools = {
  search_company: tool({
    description:
      "Find a company's ticker by name. Also returns notes: data warnings to mention if they affect the answer. If nothing matches, returns every company that can be researched.",
    inputSchema: z.object({
      query: z.string().describe("Company name or ticker, for example Titan"),
    }),
    execute: async ({ query }) => {
      const sql = getDb();
      // Ignore spaces and punctuation, so "Dr Reddy" finds "Dr. Reddy's".
      const text = query.toLowerCase().replace(/[^a-z0-9]/g, "");
      const matches = text
        ? await sql`
            select ticker, name, sector, notes, cardinality(peer_group) > 0 as can_research
            from companies
            where regexp_replace(lower(name || ' ' || ticker), '[^a-z0-9]', '', 'g')
                  like ${`%${text}%`}
            order by ticker = ${cleanTicker(query)} desc, can_research desc, name
            limit 5`
        : [];
      const [latest] = await sql`select max(as_of)::text as as_of from snapshots`;
      const answer = { matches, source: SOURCE, as_of: latest.as_of };
      if (matches.length > 0) return answer;

      const all = await sql`
        select ticker, name from companies where cardinality(peer_group) > 0 order by name`;
      return { ...answer, all_companies: all.map((c) => `${c.name} (${c.ticker})`) };
    },
  }),

  get_snapshot: tool({
    description:
      "Latest share price, market cap, 52-week range, dividend yield and valuation multiples (P/E, P/B, EV/EBITDA) for one company.",
    inputSchema: z.object({ ticker: tickerInput }),
    execute: async (input) => {
      const ticker = cleanTicker(input.ticker);
      const [row] = await getDb()`
        select s.*, s.as_of::text as day, c.name, c.sector
        from snapshots s join companies c using (ticker)
        where ticker = ${ticker} order by s.as_of desc limit 1`;
      if (!row) return notFound(ticker);
      return {
        ticker,
        name: row.name,
        sector: row.sector,
        price: rupees(row.price),
        market_cap: crore(row.market_cap_cr),
        pe_last_four_quarters: times(row.pe),
        pb: times(row.pb),
        ev_ebitda: times(row.ev_ebitda),
        dividend_yield: percent(row.dividend_yield, 2),
        high_52w: rupees(row.high_52w),
        low_52w: rupees(row.low_52w),
        source: SOURCE,
        as_of: row.day,
      };
    },
  }),

  get_financials: tool({
    description:
      "Yearly accounts for one company, newest first: revenue, EBITDA, EBIT, net income, assets, equity, debt, cash and cash flow. Up to 4 years. Each figure says if it is up or down from the year before.",
    inputSchema: z.object({
      ticker: tickerInput,
      years: z.number().int().min(1).max(4).default(4).describe("How many years, 1 to 4"),
    }),
    execute: async (input) => {
      const ticker = cleanTicker(input.ticker);
      const rows = await getDb()`
        select *, (fetched_at at time zone 'Asia/Kolkata')::date::text as day
        from financials where ticker = ${ticker}
        order by fiscal_year desc limit ${input.years + 1}`; // one extra, to compare with
      if (rows.length === 0) return notFound(ticker);
      return {
        ticker,
        years: rows.slice(0, input.years).map((row, i) => ({
          year: `FY${row.fiscal_year}`,
          revenue: moved(crore, row.revenue_cr, rows[i + 1]?.revenue_cr),
          ebitda: moved(crore, row.ebitda_cr, rows[i + 1]?.ebitda_cr),
          ebit: moved(crore, row.ebit_cr, rows[i + 1]?.ebit_cr),
          net_income: moved(crore, row.net_income_cr, rows[i + 1]?.net_income_cr),
          total_assets: moved(crore, row.total_assets_cr, rows[i + 1]?.total_assets_cr),
          current_liabilities: moved(crore, row.current_liabilities_cr, rows[i + 1]?.current_liabilities_cr),
          total_equity: moved(crore, row.total_equity_cr, rows[i + 1]?.total_equity_cr),
          total_debt: moved(crore, row.total_debt_cr, rows[i + 1]?.total_debt_cr),
          cash: moved(crore, row.cash_cr, rows[i + 1]?.cash_cr),
          operating_cash_flow: moved(crore, row.cfo_cr, rows[i + 1]?.cfo_cr),
          capex: moved(crore, row.capex_cr, rows[i + 1]?.capex_cr),
          free_cash_flow: moved(crore, row.fcf_cr, rows[i + 1]?.fcf_cr),
        })),
        source: rows[0].source,
        as_of: rows[0].day,
      };
    },
  }),

  get_ratios: tool({
    description:
      "Yearly ratios for one company, newest first: margins, ROE, ROCE, debt to equity, growth, free cash flow margin and asset turnover. Each figure says if it is up or down from the year before. Use this for questions about trends.",
    inputSchema: z.object({ ticker: tickerInput }),
    execute: async (input) => {
      const ticker = cleanTicker(input.ticker);
      const rows = await getDb()`
        select r.*, f.source, (f.fetched_at at time zone 'Asia/Kolkata')::date::text as day
        from ratios r join financials f using (ticker, fiscal_year)
        where ticker = ${ticker} order by fiscal_year desc`;
      if (rows.length === 0) return notFound(ticker);
      return {
        ticker,
        years: rows.map((row, i) => ({
          year: `FY${row.fiscal_year}`,
          revenue_growth: moved(percent, row.revenue_growth, rows[i + 1]?.revenue_growth),
          net_income_growth: moved(percent, row.pat_growth, rows[i + 1]?.pat_growth),
          ebitda_margin: moved(percent, row.ebitda_margin, rows[i + 1]?.ebitda_margin),
          net_margin: moved(percent, row.net_margin, rows[i + 1]?.net_margin),
          roe: moved(percent, row.roe, rows[i + 1]?.roe),
          roce: moved(percent, row.roce, rows[i + 1]?.roce),
          debt_to_equity: moved(times2, row.debt_to_equity, rows[i + 1]?.debt_to_equity),
          free_cash_flow_margin: moved(percent, row.fcf_margin, rows[i + 1]?.fcf_margin),
          asset_turnover: moved(times2, row.asset_turnover, rows[i + 1]?.asset_turnover),
        })),
        source: rows[0].source,
        as_of: rows[0].day,
      };
    },
  }),

  compare_peers: tool({
    description:
      "Compares one company with its peers: latest multiples and ratios for each, the peer medians, and how far the company's multiples are from those medians. Use this for 'expensive vs peers' questions.",
    inputSchema: z.object({ ticker: tickerInput }),
    execute: ({ ticker }) => comparePeers(ticker),
  }),

  get_valuation_range: tool({
    description:
      "Fair value range per share (low, mid, high) based on what the market pays for peers, how the current price compares, and a note on the method. This is a range, not a price target.",
    inputSchema: z.object({ ticker: tickerInput }),
    execute: async (input) => {
      const ticker = cleanTicker(input.ticker);
      const [row] = await getDb()`
        select v.*, v.as_of::text as day, s.price
        from valuation v join snapshots s using (ticker, as_of)
        where ticker = ${ticker} order by v.as_of desc limit 1`;
      if (!row) return notFound(ticker, "valuation");
      return {
        ticker,
        price: rupees(row.price),
        fair_value_low: rupees(row.fair_value_low, 0),
        fair_value_mid: rupees(row.fair_value_mid, 0),
        fair_value_high: rupees(row.fair_value_high, 0),
        price_vs_fair_value_mid: versus(row.price, row.fair_value_mid),
        peer_pe_25th_percentile: times(row.peer_p25_pe),
        peer_pe_median: times(row.peer_median_pe),
        peer_pe_75th_percentile: times(row.peer_p75_pe),
        peer_ev_ebitda_median: times(row.peer_median_ev_ebitda),
        method_note: row.method_note,
        source: SOURCE,
        as_of: row.day,
      };
    },
  }),

  get_price_history: tool({
    description:
      "Share price over a period: start, end, change, highest and lowest close, and month-end prices (daily for 1m). Not adjusted for dividends or demergers.",
    inputSchema: z.object({
      ticker: tickerInput,
      period: z.enum(["1m", "6m", "1y", "3y", "5y"]).default("1y"),
    }),
    execute: async (input) => {
      const ticker = cleanTicker(input.ticker);
      const days = (await getDb()`
        select date::text as date, close from price_history
        where ticker = ${ticker} and date >= (
          select max(date) from price_history where ticker = ${ticker}
        ) - ${PERIODS[input.period]}::interval
        order by date`) as { date: string; close: number }[];
      if (days.length === 0) return notFound(ticker, "price history");

      const first = days[0];
      const last = days[days.length - 1];
      const byPrice = [...days].sort((a, b) => a.close - b.close);
      const low = byPrice[0];
      const high = byPrice[byPrice.length - 1];
      const show = (day: { date: string; close: number }) =>
        `${rupees(day.close)} on ${day.date}`;

      // Keep the last day of each month, so long periods stay short to read.
      const shown =
        input.period === "1m"
          ? days
          : days.filter((day, i) => day.date.slice(0, 7) !== days[i + 1]?.date.slice(0, 7));
      return {
        ticker,
        period: input.period,
        start: show(first),
        end: show(last),
        end_vs_start: versus(last.close, first.close),
        highest_close: show(high),
        lowest_close: show(low),
        prices: shown.map((day) => ({ date: day.date, close: rupees(day.close) })),
        source: SOURCE,
        as_of: last.date,
      };
    },
  }),
} satisfies ToolSet;
