import { getDb } from "@/lib/db";

// Company details and chart figures for the pages.

export type Company = { ticker: string; name: string; sector: string };

// One row of the table on the home page. A figure is null when it isn't available.
export type CompanyRow = Company & {
  price: number | null;
  market_cap_cr: number | null;
  pe: number | null;
  roe: number | null;
  vs_fair_value: number | null; // 0.2 means the price is 20% above the middle fair value
};

// Every company a visitor can research (the extra peers are left out), with its
// newest figures.
export async function getCompanies() {
  const rows = await getDb()`
    select c.ticker, c.name, c.sector, s.price, s.market_cap_cr, s.pe, r.roe,
           s.price / nullif(v.fair_value_mid, 0) - 1 as vs_fair_value
    from companies c
    left join lateral (select * from snapshots where ticker = c.ticker order by as_of desc limit 1) s on true
    left join lateral (select * from valuation where ticker = c.ticker order by as_of desc limit 1) v on true
    left join lateral (select * from ratios where ticker = c.ticker order by fiscal_year desc limit 1) r on true
    where cardinality(c.peer_group) > 0 order by lower(c.name)`;
  return rows as CompanyRow[];
}

// Only the names, for the search boxes.
export async function getCompanyList() {
  const rows = await getDb()`
    select ticker, name, sector from companies
    where cardinality(peer_group) > 0 order by lower(name)`;
  return rows as Company[];
}

export async function getCompany(ticker: string) {
  const [row] = await getDb()`
    select ticker, name, sector, kind, notes from companies
    where ticker = ${ticker} and cardinality(peer_group) > 0`;
  return row as (Company & { kind: "company" | "lender"; notes: string[] }) | undefined;
}

export type ChartYear = {
  year: string;
  income: number | null; // ₹ crore: revenue, or net interest income for a lender
  margin: number | null; // decimals: EBITDA margin, or net interest margin for a lender
  roe: number | null;
  last: number | null; // ₹ crore: free cash flow, or loans for a lender
};

// The last 4 years for the charts, oldest first.
export async function getChartYears(ticker: string) {
  const rows = await getDb()`
    select 'FY' || fiscal_year as year, coalesce(f.nii_cr, f.revenue_cr) as income,
           coalesce(r.nim, r.ebitda_margin) as margin, r.roe,
           coalesce(f.loans_cr, f.fcf_cr) as last
    from financials f join ratios r using (ticker, fiscal_year)
    where ticker = ${ticker} order by fiscal_year desc limit 4`;
  return rows.reverse() as ChartYear[];
}

// The newest price and valuation, for the top of the company page.
export type Overview = {
  day: string;
  price: number;
  market_cap_cr: number | null;
  pe: number | null;
  pb: number | null;
  dividend_yield: number | null;
  high_52w: number | null;
  low_52w: number | null;
  fair_value_low: number | null; // null when there are no fair peers: method_note says why
  fair_value_mid: number | null;
  fair_value_high: number | null;
  method_note: string | null;
  by_method: { name: string; low: number; mid: number; high: number }[] | null;
  debt_to_equity: number | null; // companies only
  equity_to_assets: number | null; // banks and NBFCs only
};

export async function getOverview(ticker: string) {
  const [row] = await getDb()`
    select s.as_of::text as day, s.price, s.market_cap_cr, s.pe, s.pb, s.dividend_yield, s.high_52w, s.low_52w,
           v.fair_value_low, v.fair_value_mid, v.fair_value_high, v.method_note, v.by_method,
           r.debt_to_equity, r.equity_to_assets
    from snapshots s
    left join valuation v using (ticker, as_of)
    left join lateral (select * from ratios where ticker = s.ticker order by fiscal_year desc limit 1) r on true
    where s.ticker = ${ticker} order by s.as_of desc limit 1`;
  return row as Overview | undefined;
}

// Daily closing prices for up to 5 years, oldest first.
export type PricePoint = { day: string; close: number };

export async function getPrices(ticker: string) {
  const rows = await getDb()`
    select date::text as day, round(close::numeric, 2)::float as close
    from price_history where ticker = ${ticker} order by date`;
  return rows as PricePoint[];
}

// How many companies can be researched, and the date of the newest prices.
export async function getDataStatus() {
  const [row] = await getDb()`
    select (select count(*)::int from companies where cardinality(peer_group) > 0) as companies,
           (select count(*)::int from documents) as documents,
           (select to_char(max(as_of), 'FMDD Month YYYY') from snapshots) as date`;
  return { companies: row.companies as number, documents: row.documents as number, date: (row.date as string).replace(/\s+/g, " ") };
}
