import { tool } from "ai";
import { z } from "zod";
import { getDb } from "@/lib/data/db";
import { type Kind, isFinancial } from "@/lib/kinds";
import { type Columns, cleanTicker, notFound, tickerInput } from "./shared";
import { type Maybe, crore, moved, percent, times2 } from "./text";

// Yearly accounts and ratios. To show the AI another figure, add a line to a list below.

const FINANCIALS: Record<Kind, Columns> = {
  company: {
    revenue: ["revenue_cr", crore],
    ebitda: ["ebitda_cr", crore],
    ebit: ["ebit_cr", crore],
    net_income: ["net_income_cr", crore],
    total_assets: ["total_assets_cr", crore],
    current_liabilities: ["current_liabilities_cr", crore],
    total_equity: ["total_equity_cr", crore],
    total_debt: ["total_debt_cr", crore],
    cash: ["cash_cr", crore],
    operating_cash_flow: ["cfo_cr", crore],
    capex: ["capex_cr", crore],
    free_cash_flow: ["fcf_cr", crore],
  },
  bank: {
    net_interest_income: ["nii_cr", crore],
    interest_income: ["interest_income_cr", crore],
    net_income: ["net_income_cr", crore],
    loans: ["loans_cr", crore],
    total_assets: ["total_assets_cr", crore],
    total_equity: ["total_equity_cr", crore],
    total_debt_excluding_deposits: ["total_debt_cr", crore],
  },
  nbfc: {
    total_income: ["revenue_cr", crore],
    net_interest_income: ["nii_cr", crore],
    net_income: ["net_income_cr", crore],
    loans: ["loans_cr", crore],
    total_assets: ["total_assets_cr", crore],
    total_equity: ["total_equity_cr", crore],
    total_debt: ["total_debt_cr", crore],
  },
  insurer: {
    total_income: ["revenue_cr", crore],
    claims_and_benefits: ["claims_cr", crore],
    net_income: ["net_income_cr", crore],
    total_assets: ["total_assets_cr", crore],
    total_equity: ["total_equity_cr", crore],
    total_debt: ["total_debt_cr", crore],
  },
};

const RATIOS: Record<Kind, Columns> = {
  company: {
    revenue_growth: ["revenue_growth", percent],
    net_income_growth: ["pat_growth", percent],
    ebitda_margin: ["ebitda_margin", percent],
    net_margin: ["net_margin", percent],
    roe: ["roe", percent],
    roce: ["roce", percent],
    debt_to_equity: ["debt_to_equity", times2],
    free_cash_flow_margin: ["fcf_margin", percent],
    asset_turnover: ["asset_turnover", times2],
  },
  bank: {
    net_interest_margin_on_total_assets: ["nim", percent],
    roa: ["roa", percent],
    roe: ["roe", percent],
    equity_to_assets: ["equity_to_assets", percent],
    net_interest_income_growth: ["nii_growth", percent],
    loan_growth: ["loan_growth", percent],
    net_income_growth: ["pat_growth", percent],
  },
  nbfc: {
    total_income_growth: ["revenue_growth", percent],
    net_interest_margin_on_total_assets: ["nim", percent],
    roa: ["roa", percent],
    roe: ["roe", percent],
    net_margin: ["net_margin", percent],
    equity_to_assets: ["equity_to_assets", percent],
    debt_to_equity: ["debt_to_equity", times2],
    loan_growth: ["loan_growth", percent],
    net_income_growth: ["pat_growth", percent],
  },
  insurer: {
    total_income_growth: ["revenue_growth", percent],
    net_margin: ["net_margin", percent],
    claims_to_total_income: ["claims_to_income", percent],
    roa: ["roa", percent],
    roe: ["roe", percent],
    equity_to_assets: ["equity_to_assets", percent],
    net_income_growth: ["pat_growth", percent],
  },
};

const LENDER_NOTE =
  "so EBITDA, ROCE and free cash flow are not used. Bad loans (NPAs), CASA and capital ratios are not in the accounts data. If the company has documents, try search_documents for those.";
const NOTES: Record<Exclude<Kind, "company">, string> = {
  bank: `This is a bank, ${LENDER_NOTE}`,
  nbfc: `This is an NBFC, ${LENDER_NOTE}`,
  insurer:
    "This is an insurer, so EBITDA, ROCE and free cash flow are not used. Total income is premiums plus what its investments earned, so it moves with the stock market. Embedded value, new business margin, the combined ratio and solvency are not in the accounts data. If the company has documents, try search_documents for those.",
};
const noteFor = (kind: Kind) => (isFinancial(kind) ? { note: NOTES[kind as keyof typeof NOTES] } : {});

// Turns database rows (newest first) into one block per year, with directions.
function byYear(rows: Record<string, Maybe>[], columns: Columns, count: number) {
  return rows.slice(0, count).map((row, i) => ({
    year: `FY${row.fiscal_year}`,
    ...Object.fromEntries(
      Object.entries(columns).map(([name, [column, write]]) => [
        name,
        moved(write, row[column], rows[i + 1]?.[column], `FY${rows[i + 1]?.fiscal_year}`),
      ]),
    ),
  }));
}

export const get_financials = tool({
  description:
    "Yearly accounts for one company, newest first: revenue, EBITDA, EBIT, net income, assets, equity, debt, cash and cash flow. For banks and NBFCs: net interest income, loans, net income, assets and equity. For insurers: total income, claims, net income, assets and equity. Up to 4 years. Each figure says if it is up or down from the year before.",
  inputSchema: z.object({
    ticker: tickerInput,
    years: z.number().int().min(1).max(4).default(4).describe("How many years, 1 to 4"),
  }),
  execute: async (input) => {
    const ticker = cleanTicker(input.ticker);
    const rows = await getDb()`
      select f.*, c.kind, (fetched_at at time zone 'Asia/Kolkata')::date::text as day
      from financials f join companies c using (ticker) where ticker = ${ticker}
      order by fiscal_year desc limit ${input.years + 1}`; // one extra, to compare with
    if (rows.length === 0) return notFound(ticker);
    const kind = rows[0].kind as Kind;
    return {
      ticker,
      years: byYear(rows, FINANCIALS[kind], input.years),
      ...noteFor(kind),
      source: rows[0].source,
      as_of: rows[0].day,
    };
  },
});

export const get_ratios = tool({
  description:
    "Yearly ratios for one company, newest first: margins, ROE, ROCE, debt to equity, growth, free cash flow margin and asset turnover. For banks and NBFCs: net interest margin, ROA, ROE, equity to assets, and growth in loans and income. For insurers: income growth, net margin, claims to income, ROE and equity to assets. Each figure says if it is up or down from the year before. Use this for questions about trends.",
  inputSchema: z.object({ ticker: tickerInput }),
  execute: async (input) => {
    const ticker = cleanTicker(input.ticker);
    const rows = await getDb()`
      select r.*, c.kind, f.source, (f.fetched_at at time zone 'Asia/Kolkata')::date::text as day
      from ratios r join financials f using (ticker, fiscal_year) join companies c using (ticker)
      where ticker = ${ticker} order by fiscal_year desc`;
    if (rows.length === 0) return notFound(ticker);
    const kind = rows[0].kind as Kind;
    return {
      ticker,
      years: byYear(rows, RATIOS[kind], rows.length),
      ...noteFor(kind),
      source: rows[0].source,
      as_of: rows[0].day,
    };
  },
});
