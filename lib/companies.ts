import { getDb } from "@/lib/db";

// Company details and chart figures for the pages.

export type Company = { ticker: string; name: string; sector: string };

// Every company a visitor can research (the extra peers are left out).
export async function getCompanies() {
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
};

// The last 4 years for the charts, oldest first.
export async function getChartYears(ticker: string) {
  const rows = await getDb()`
    select 'FY' || fiscal_year as year, coalesce(f.nii_cr, f.revenue_cr) as income,
           coalesce(r.nim, r.ebitda_margin) as margin, r.roe
    from financials f join ratios r using (ticker, fiscal_year)
    where ticker = ${ticker} order by fiscal_year desc limit 4`;
  return rows.reverse() as ChartYear[];
}

// The companies that have a saved example note, for the home page.
export async function getExampleList() {
  const rows = await getDb()`
    select distinct on (ticker) ticker, c.name, question
    from agent_runs join companies c using (ticker)
    where is_example order by ticker, created_at desc`;
  return rows as { ticker: string; name: string; question: string }[];
}

// How many companies can be researched, and the date of the newest prices.
export async function getDataStatus() {
  const [row] = await getDb()`
    select (select count(*)::int from companies where cardinality(peer_group) > 0) as companies,
           (select to_char(max(as_of), 'FMDD Month YYYY') from snapshots) as date`;
  return { companies: row.companies as number, date: (row.date as string).replace(/\s+/g, " ") };
}
