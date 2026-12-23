import { getDb } from "@/lib/data/db";

// Reads the discounted cash flow the pipeline worked out (see pipeline/dcf.py).

export type Dcf = {
  day: string;
  price: number;
  method_note: string;
  value_mid: number | null; // null when a DCF makes no sense: method_note says why
  value_low: number;
  value_high: number;
  beta: number;
  cost_of_equity: number;
  discount_rate: number;
  base_profit_cr: number; // operating profit after tax
  return_on_capital: number;
  first_growth: number;
  terminal_growth: number;
  debt_cr: number;
  shares_cr: number;
  growth_in_price: number | null; // null when no growth from -20% to 60% fits the price
  years: { year: number; growth: number; profit_cr: number; fcf_cr: number; value_today_cr: number }[];
  grid: { discount_rate: number; values: { terminal_growth: number; value: number }[] }[];
};

export async function getDcf(ticker: string) {
  const [row] = await getDb()`
    select d.*, d.as_of::text as day, s.price
    from dcf d join snapshots s using (ticker, as_of)
    where ticker = ${ticker} order by d.as_of desc limit 1`;
  return row as Dcf | undefined;
}
