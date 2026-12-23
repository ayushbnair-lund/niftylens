import { getDb } from "@/lib/data/db";

// Company details and chart figures for the pages.

export type Company = { ticker: string; name: string; sector: string };

// One company in the market map and on the Companies page. A figure is null when it
// isn't available. For lenders, margin is net interest margin and growth is the
// growth of net interest income.
export type CompanyRow = Company & {
  kind: "company" | "lender";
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
           coalesce(r.nim, r.ebitda_margin) as margin, coalesce(r.nii_growth, r.revenue_growth) as growth,
           s.price / nullif(v.fair_value_mid, 0) - 1 as vs_fair_value
    from companies c
    left join lateral (select * from snapshots where ticker = c.ticker order by as_of desc limit 1) s on true
    left join lateral (select * from valuation where ticker = c.ticker order by as_of desc limit 1) v on true
    left join lateral (select * from ratios where ticker = c.ticker order by fiscal_year desc limit 1) r on true
    left join lateral (
      select array_agg(close order by date desc) as closes
      from (select date, close from price_history where ticker = c.ticker order by date desc limit 2) last_two
    ) d on true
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
    select ticker, name, sector, kind, notes, about from companies
    where ticker = ${ticker} and cardinality(peer_group) > 0`;
  return row as (Company & { kind: "company" | "lender"; notes: string[]; about: string | null }) | undefined;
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
  debt_to_equity: number | null; // companies only
  equity_to_assets: number | null; // banks and NBFCs only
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

// Daily closing prices for up to 5 years, oldest first.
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
      where cardinality(peer_group) > 0 and as_of = (select max(as_of) from snapshots)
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

// How many companies can be researched, and the date of the newest prices.
export async function getDataStatus() {
  const [row] = await getDb()`
    select (select count(*)::int from companies where cardinality(peer_group) > 0) as companies,
           (select count(*)::int from documents) as documents,
           (select to_char(max(as_of), 'FMDD Month YYYY') from snapshots) as date`;
  return { companies: row.companies as number, documents: row.documents as number, date: (row.date as string).replace(/\s+/g, " ") };
}
