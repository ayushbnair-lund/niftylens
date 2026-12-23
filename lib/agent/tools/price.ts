import { tool } from "ai";
import { z } from "zod";
import { getDb } from "@/lib/data/db";
import { isFinancial } from "@/lib/kinds";
import { SOURCE, cleanTicker, notFound, tickerInput } from "./shared";
import { crore, percent, rupees, times, versus } from "./text";

// The share price: today's figures, and how it moved over a period.

export const get_snapshot = tool({
  description:
    "Latest share price, market cap, 52-week range, dividend yield and valuation multiples (P/E, P/B, EV/EBITDA) for one company.",
  inputSchema: z.object({ ticker: tickerInput }),
  execute: async (input) => {
    const ticker = cleanTicker(input.ticker);
    const [row] = await getDb()`
      select s.*, s.as_of::text as day, c.name, c.sector, c.kind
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
      ev_ebitda: isFinancial(row.kind) ? "not used for banks, NBFCs and insurers" : times(row.ev_ebitda),
      dividend_yield: percent(row.dividend_yield, 2),
      high_52w: rupees(row.high_52w),
      low_52w: rupees(row.low_52w),
      source: SOURCE,
      as_of: row.day,
    };
  },
});

const PERIODS = {
  "1m": "1 month",
  "6m": "6 months",
  "1y": "1 year",
  "2y": "2 years",
};

export const get_price_history = tool({
  description:
    "Share price over a period: start, end, change, highest and lowest close, and month-end prices (daily for 1m). Up to 2 years: say so if asked about longer. Not adjusted for dividends or demergers.",
  inputSchema: z.object({
    ticker: tickerInput,
    period: z.enum(["1m", "6m", "1y", "2y"]).default("1y"),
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
});
