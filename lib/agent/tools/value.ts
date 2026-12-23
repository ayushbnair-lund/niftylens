import { tool } from "ai";
import { z } from "zod";
import { getDb } from "@/lib/data/db";
import { getDcf } from "@/lib/data/dcf";
import { DCF_SOURCE, SOURCE, cleanTicker, notFound, tickerInput } from "./shared";
import { MISSING, crore, digits, percent, rupees, times, versus } from "./text";

// What a company might be worth: compared with its peers, and by discounted cash flow.

export const get_valuation_range = tool({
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
      ...(row.peer_median_pb != null
        ? { peer_pb_median: times(row.peer_median_pb) }
        : { peer_ev_ebitda_median: times(row.peer_median_ev_ebitda) }),
      method_note: row.method_note,
      source: SOURCE,
      as_of: row.day,
    };
  },
});

export const get_dcf = tool({
  description:
    "Discounted cash flow (DCF) for one company: value per share (low, mid, high), every assumption behind it, and the growth today's price would need. Use it for questions about DCF, intrinsic value, or what growth the price assumes. Not available for banks, NBFCs and insurers. Not a price target.",
  inputSchema: z.object({ ticker: tickerInput }),
  execute: async (input) => {
    const ticker = cleanTicker(input.ticker);
    const row = await getDcf(ticker);
    if (!row) return { ...notFound(ticker, "DCF"), reason: "A DCF is not made for banks, NBFCs and insurers, because money is their raw material." };
    if (row.value_mid == null) {
      return { ticker, dcf: MISSING, reason: row.method_note, source: DCF_SOURCE, as_of: row.day };
    }
    return {
      ticker,
      price: rupees(row.price),
      value_low: rupees(row.value_low, 0),
      value_mid: rupees(row.value_mid, 0),
      value_high: rupees(row.value_high, 0),
      price_vs_value_mid: versus(row.price, row.value_mid),
      growth_todays_price_needs:
        row.growth_in_price == null
          ? "no growth rate from -20% to 60% a year for 5 years gives today's price"
          : `${percent(row.growth_in_price)} a year for 5 years`,
      assumptions: {
        starting_operating_profit_after_tax: crore(row.base_profit_cr),
        return_on_capital: percent(row.return_on_capital),
        profit_growth_first_5_years: percent(row.first_growth),
        growth_after_year_10: percent(row.terminal_growth),
        discount_rate: percent(row.discount_rate),
        beta: digits(row.beta, 2),
      },
      method_note: row.method_note,
      warning: "A DCF changes a lot with small changes in its assumptions. Always say so.",
      source: DCF_SOURCE,
      as_of: row.day,
    };
  },
});
