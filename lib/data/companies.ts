import { cache } from "react";
import { getDb } from "@/lib/data/db";
import type { Kind } from "@/lib/kinds";
import type { Company, Listed } from "@/lib/types";

// Company details and chart figures for the pages.

// One company in the market map and on the Companies page. A figure is null when it
// isn't available. What margin and growth mean for each kind is in lib/kinds.ts.
export type CompanyRow = Company & {
  kind: Kind;
  price: number | null;
  change: number | null; // the last trading day's move: 0.012 is +1.2%
  market_cap_cr: number | null;
  pe: number | null;
  pb: number | null;
  ev_ebitda: number | null;
  dividend_yield: number | null;
  roe: number | null;
  roce: number | null;
  margin: number | null;
  net_margin: number | null;
  growth: number | null;
  profit_growth: number | null;
  debt_to_equity: number | null;
  vs_fair_value: number | null; // 0.2 means the price is 20% above the middle fair value
};

// Every company a visitor can research (the extra peers are left out), with its
// newest figures.
export async function getCompanies() {
  const rows = await getDb()`
    select c.ticker, c.name, c.sector, c.kind, s.price, s.market_cap_cr, s.pe, s.pb, s.ev_ebitda, s.dividend_yield,
           d.closes[1] / nullif(d.closes[2], 0) - 1 as change,
           r.roe, r.roce, r.net_margin, r.debt_to_equity, r.pat_growth as profit_growth,
           case c.kind when 'company' then r.ebitda_margin when 'insurer' then r.net_margin else r.nim end as margin,
           case c.kind when 'bank' then r.nii_growth else r.revenue_growth end as growth,
           s.price / nullif(v.fair_value_mid, 0) - 1 as vs_fair_value
    from companies c
    left join lateral (select * from snapshots where ticker = c.ticker order by as_of desc limit 1) s on true
    left join lateral (select * from valuation where ticker = c.ticker order by as_of desc limit 1) v on true
    left join lateral (select * from ratios where ticker = c.ticker order by fiscal_year desc limit 1) r on true
    left join lateral (
      select array_agg(close order by date desc) as closes
      from (select date, close from price_history where ticker = c.ticker order by date desc limit 2) last_two
    ) d on true
    where c.covered order by lower(c.name)`;
  return rows as CompanyRow[];
}

// Every name we know, for the search boxes: the ones people can research, largest first,
// then the ones whose data isn't good enough yet, each with the largest similar companies
// to try. A page that needs it twice reads it once.
export const getCompanyList = cache(async () => {
  const rows = await getDb()`
    select c.ticker, c.name, c.sector, case when not c.covered then coalesce(similar_ones.list, '[]') end as instead
    from companies c
    left join lateral (
      select jsonb_agg(jsonb_build_object('ticker', ticker, 'name', name)) as list
      from (
        select o.ticker, o.name from companies o
        join lateral (select market_cap_cr from snapshots where ticker = o.ticker order by as_of desc limit 1) s on true
        where not c.covered and o.covered and o.kind = c.kind and o.sector = c.sector
        order by coalesce(o.industry = c.industry, false) desc, s.market_cap_cr desc limit 3
      ) largest
    ) similar_ones on true
    left join lateral (select market_cap_cr from snapshots where ticker = c.ticker order by as_of desc limit 1) size on true
    order by c.covered desc, size.market_cap_cr desc nulls last, lower(c.name)`;
  return rows.map(({ instead, ...company }) => (instead ? { ...company, instead } : company)) as Listed[];
});

// The same for one ticker, or undefined if we have never heard of it.
export async function getUncovered(ticker: string) {
  return (await getCompanyList()).find((company) => company.ticker === ticker && company.instead);
}

export async function getCompany(ticker: string) {
  const [row] = await getDb()`
    select ticker, name, sector, kind, notes, about,
           exists (select from documents where ticker = companies.ticker) as has_documents
    from companies
    where ticker = ${ticker} and covered`;
  return row as (Company & { kind: Kind; notes: string[]; about: string | null; has_documents: boolean }) | undefined;
}

// What the first, second and last are for each kind of company is in lib/kinds.ts.
export type ChartYear = {
  year: string;
  income: number | null; // ₹ crore
  margin: number | null; // decimals
  roe: number | null;
  last: number | null; // ₹ crore
};

// The last 4 years for the charts, oldest first.
export async function getChartYears(ticker: string) {
  const rows = await getDb()`
    select 'FY' || fiscal_year as year, r.roe,
           case c.kind when 'bank' then f.nii_cr else f.revenue_cr end as income,
           case c.kind when 'company' then r.ebitda_margin when 'insurer' then r.net_margin else r.nim end as margin,
           case c.kind when 'company' then f.fcf_cr when 'insurer' then f.claims_cr else f.loans_cr end as last
    from financials f join ratios r using (ticker, fiscal_year) join companies c using (ticker)
    where ticker = ${ticker} order by fiscal_year desc limit 4`;
  return rows.reverse() as ChartYear[];
}

// Every line of the accounts and every ratio, up to 4 years, oldest first.
export type FullYear = { year: string; source: string; figures: Record<string, number | null> };

export async function getFullYears(ticker: string) {
  const rows = await getDb()`
    select 'FY' || fiscal_year as year, f.source, to_jsonb(f) || to_jsonb(r) as figures
    from financials f join ratios r using (ticker, fiscal_year)
    where ticker = ${ticker} order by fiscal_year desc limit 4`;
  return rows.reverse() as FullYear[];
}

// The newest price and valuation, for the top of the company page.
export type Overview = {
  day: string;
  price: number;
  market_cap_cr: number | null;
  pe: number | null;
  pb: number | null;
  ev_ebitda: number | null;
  dividend_yield: number | null;
  high_52w: number | null;
  low_52w: number | null;
  fair_value_low: number | null; // null when there are no fair peers: method_note says why
  fair_value_mid: number | null;
  fair_value_high: number | null;
  method_note: string | null;
  by_method: { name: string; low: number; mid: number; high: number }[] | null;
  debt_to_equity: number | null; // companies and NBFCs
  equity_to_assets: number | null; // banks, NBFCs and insurers
};

export async function getOverview(ticker: string) {
  const [row] = await getDb()`
    select s.as_of::text as day, s.price, s.market_cap_cr, s.pe, s.pb, s.ev_ebitda, s.dividend_yield, s.high_52w, s.low_52w,
           v.fair_value_low, v.fair_value_mid, v.fair_value_high, v.method_note, v.by_method,
           r.debt_to_equity, r.equity_to_assets
    from snapshots s
    left join valuation v using (ticker, as_of)
    left join lateral (select * from ratios where ticker = s.ticker order by fiscal_year desc limit 1) r on true
    where s.ticker = ${ticker} order by s.as_of desc limit 1`;
  return row as Overview | undefined;
}

// Daily closing prices for up to 2 years, oldest first.
export type PricePoint = { day: string; close: number };

export async function getPrices(ticker: string) {
  const rows = await getDb()`
    select date::text as day, round(close::numeric, 2)::float as close
    from price_history where ticker = ${ticker} order by date`;
  return rows as PricePoint[];
}

// The hills behind the dashboard: the last year of prices of the three biggest
// companies, smoothed to about 60 points and scaled from 0 to 1.
export async function getHills() {
  const rows = await getDb()`
    select ticker, array_agg(close order by date) as closes
    from price_history
    where ticker in (
      select ticker from snapshots join companies using (ticker)
      where covered and as_of = (select max(as_of) from snapshots)
      order by market_cap_cr desc nulls last limit 3
    ) and date > current_date - 365
    group by ticker`;
  return rows.map(({ closes }) => {
    const low = Math.min(...closes);
    const span = Math.max(...closes) - low || 1;
    const step = Math.max(1, Math.floor(closes.length / 60));
    return (closes as number[]).filter((_, index) => index % step === 0).map((close) => Number(((close - low) / span).toFixed(3)));
  });
}

// The date of the newest prices, such as "23 December 2026". The site never says how many
// companies it covers.
export async function getPriceDate() {
  const [row] = await getDb()`select to_char(max(as_of), 'FMDD FMMonth YYYY') as date from snapshots`;
  return row.date as string;
}
