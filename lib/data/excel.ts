import writeExcelFile, { type Cell } from "write-excel-file/node";
import { getDb } from "@/lib/data/db";
import { getDcf, type Dcf } from "@/lib/data/dcf";
import { type Kind, isFinancial } from "@/lib/kinds";

// Builds the Excel file for one company. Reported figures are typed in (blue, as
// analysts do). Everything worked out from them is a live formula (black), so you
// can change an assumption and watch the answer move. Each formula also carries
// the pipeline's answer, so the file is right even in programs that don't calculate.

type Row = Record<string, number | null>;

const CRORE = "#,##0";
const PERCENT = "0.0%";
const TIMES = '0.0"x"';
const TIMES2 = '0.00"x"';
const RUPEES = "#,##0.00";
const BLUE = "#0000FF";

const text = (value: string): Cell => ({ value });
const bold = (value: string): Cell => ({ value, fontWeight: "bold" });
const none: Cell = { value: "n/a", textColor: "#808080" };

function input(value: number | null | undefined, format: string): Cell {
  return value == null ? none : { value, format, textColor: BLUE };
}

// If the pipeline had no answer (a loss, or no earlier year), neither does the file.
function formula(code: string, value: number | null | undefined, format: string): Cell {
  return value == null ? none : { formula: code, value, type: Number, format };
}

const column = (index: number) => String.fromCharCode(65 + index); // 0 is A

// --- Accounts and ratios ---------------------------------------------------------

type Line = [label: string, column: string];
// {revenue} means that line in the same year, {revenue-1} the year before.
type Ratio = [label: string, column: string, formula: string, format: string];

const LINES: Record<Kind, Line[]> = {
  company: [
    ["Revenue", "revenue_cr"],
    ["EBITDA", "ebitda_cr"],
    ["EBIT", "ebit_cr"],
    ["Net income", "net_income_cr"],
    ["Total assets", "total_assets_cr"],
    ["Current liabilities", "current_liabilities_cr"],
    ["Total equity", "total_equity_cr"],
    ["Total debt", "total_debt_cr"],
    ["Cash and short-term investments", "cash_cr"],
    ["Operating cash flow", "cfo_cr"],
    ["Capex", "capex_cr"],
    ["Free cash flow", "fcf_cr"],
  ],
  bank: [
    ["Net interest income", "nii_cr"],
    ["Interest income", "interest_income_cr"],
    ["Net income", "net_income_cr"],
    ["Loans", "loans_cr"],
    ["Total assets", "total_assets_cr"],
    ["Total equity", "total_equity_cr"],
    ["Total debt (excluding deposits)", "total_debt_cr"],
  ],
  nbfc: [
    ["Total income", "revenue_cr"],
    ["Net interest income", "nii_cr"],
    ["Net income", "net_income_cr"],
    ["Loans", "loans_cr"],
    ["Total assets", "total_assets_cr"],
    ["Total equity", "total_equity_cr"],
    ["Total debt", "total_debt_cr"],
  ],
  insurer: [
    ["Total income", "revenue_cr"],
    ["Claims and benefits", "claims_cr"],
    ["Net income", "net_income_cr"],
    ["Total assets", "total_assets_cr"],
    ["Total equity", "total_equity_cr"],
  ],
};

// The same sum for each kind of company, where it applies.
const NIM: Ratio = ["Net interest margin (on all assets)", "nim", "{nii_cr}/AVERAGE({total_assets_cr},{total_assets_cr-1})", PERCENT];
const ROA: Ratio = ["ROA", "roa", "{net_income_cr}/AVERAGE({total_assets_cr},{total_assets_cr-1})", PERCENT];
const ROE: Ratio = ["ROE", "roe", "{net_income_cr}/AVERAGE({total_equity_cr},{total_equity_cr-1})", PERCENT];
const NET_MARGIN: Ratio = ["Net margin", "net_margin", "{net_income_cr}/{revenue_cr}", PERCENT];
const EQUITY_TO_ASSETS: Ratio = ["Equity to assets", "equity_to_assets", "{total_equity_cr}/{total_assets_cr}", PERCENT];
const DEBT_TO_EQUITY: Ratio = ["Debt to equity", "debt_to_equity", "{total_debt_cr}/{total_equity_cr}", TIMES2];
const INCOME_GROWTH: Ratio = ["Total income growth", "revenue_growth", "{revenue_cr}/{revenue_cr-1}-1", PERCENT];
const LOAN_GROWTH: Ratio = ["Loan growth", "loan_growth", "{loans_cr}/{loans_cr-1}-1", PERCENT];
const PROFIT_GROWTH: Ratio = ["Net income growth", "pat_growth", "{net_income_cr}/{net_income_cr-1}-1", PERCENT];

const RATIOS: Record<Kind, Ratio[]> = {
  company: [
    ["Revenue growth", "revenue_growth", "{revenue_cr}/{revenue_cr-1}-1", PERCENT],
    PROFIT_GROWTH,
    ["EBITDA margin", "ebitda_margin", "{ebitda_cr}/{revenue_cr}", PERCENT],
    NET_MARGIN,
    ROE,
    ["ROCE", "roce", "{ebit_cr}/({total_assets_cr}-{current_liabilities_cr})", PERCENT],
    DEBT_TO_EQUITY,
    ["Free cash flow margin", "fcf_margin", "{fcf_cr}/{revenue_cr}", PERCENT],
    ["Asset turnover", "asset_turnover", "{revenue_cr}/AVERAGE({total_assets_cr},{total_assets_cr-1})", TIMES2],
  ],
  bank: [
    NIM,
    ROA,
    ROE,
    EQUITY_TO_ASSETS,
    ["Net interest income growth", "nii_growth", "{nii_cr}/{nii_cr-1}-1", PERCENT],
    LOAN_GROWTH,
    PROFIT_GROWTH,
  ],
  nbfc: [INCOME_GROWTH, NIM, ROA, ROE, NET_MARGIN, EQUITY_TO_ASSETS, DEBT_TO_EQUITY, LOAN_GROWTH, PROFIT_GROWTH],
  insurer: [
    INCOME_GROWTH,
    NET_MARGIN,
    ["Claims to total income", "claims_to_income", "{claims_cr}/{revenue_cr}", PERCENT],
    ROA,
    ROE,
    EQUITY_TO_ASSETS,
    PROFIT_GROWTH,
  ],
};

function accountsSheet(kind: Kind, years: Row[], source: string) {
  const lines = LINES[kind];
  const rowOf = Object.fromEntries(lines.map(([, name], i) => [name, i + 2])); // row 1 has the years
  const rows: Cell[][] = [
    [bold("₹ crore"), ...years.map((year) => bold(`FY${year.fiscal_year}`))],
    ...lines.map(([label, name]) => [
      text(label),
      ...years.map((year, i) =>
        name === "fcf_cr"
          ? formula(`${column(i + 1)}${rowOf.cfo_cr}-${column(i + 1)}${rowOf.capex_cr}`, year.fcf_cr, CRORE)
          : input(year[name], CRORE),
      ),
    ]),
    [],
    [bold("Ratios"), ...years.map(() => null)],
    ...RATIOS[kind].map(([label, name, pattern, format]) => [
      text(label),
      ...years.map((year, i) =>
        formula(
          pattern.replace(/\{(\w+?)(-1)?\}/g, (_, line: string, before?: string) =>
            `${column(before ? i : i + 1)}${rowOf[line]}`,
          ),
          year[name],
          format,
        ),
      ),
    ]),
    [],
    [text(`Source: ${source}`)],
  ];
  return rows;
}

// --- Peers -------------------------------------------------------------------------

const PEER_COLUMNS: Record<Kind, [label: string, column: string, format: string][]> = {
  company: [
    ["P/E", "pe", TIMES],
    ["EV/EBITDA", "ev_ebitda", TIMES],
    ["P/B", "pb", TIMES],
    ["Revenue growth", "revenue_growth", PERCENT],
    ["EBITDA margin", "ebitda_margin", PERCENT],
    ["ROE", "roe", PERCENT],
    ["ROCE", "roce", PERCENT],
    ["Debt to equity", "debt_to_equity", TIMES2],
  ],
  bank: [
    ["P/E", "pe", TIMES],
    ["P/B", "pb", TIMES],
    ["Net interest margin", "nim", PERCENT],
    ["ROA", "roa", PERCENT],
    ["ROE", "roe", PERCENT],
    ["Equity to assets", "equity_to_assets", PERCENT],
    ["Loan growth", "loan_growth", PERCENT],
  ],
  nbfc: [
    ["P/E", "pe", TIMES],
    ["P/B", "pb", TIMES],
    ["Total income growth", "revenue_growth", PERCENT],
    ["Net interest margin", "nim", PERCENT],
    ["ROA", "roa", PERCENT],
    ["ROE", "roe", PERCENT],
    ["Debt to equity", "debt_to_equity", TIMES2],
  ],
  insurer: [
    ["P/E", "pe", TIMES],
    ["P/B", "pb", TIMES],
    ["Total income growth", "revenue_growth", PERCENT],
    ["Net margin", "net_margin", PERCENT],
    ["Claims to total income", "claims_to_income", PERCENT],
    ["ROE", "roe", PERCENT],
    ["Equity to assets", "equity_to_assets", PERCENT],
  ],
};

function median(values: (number | null)[]) {
  const sorted = values.filter((v) => v != null).sort((a, b) => a - b);
  if (sorted.length < 3) return null; // the same rule as the website
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function peersSheet(kind: Kind, rows: (Row & { name: unknown })[]) {
  const columns = PEER_COLUMNS[kind];
  const peers = rows.slice(1); // the company itself comes first
  return [
    [bold("Company"), ...columns.map(([label]) => bold(label))],
    ...rows.map((row) => [text(String(row.name)), ...columns.map(([, name, format]) => input(row[name], format))]),
    [
      bold("Peer median (without the company)"),
      ...columns.map(([, name, format], i) =>
        formula(
          `MEDIAN(${column(i + 1)}3:${column(i + 1)}${rows.length + 1})`,
          median(peers.map((peer) => peer[name])),
          format,
        ),
      ),
    ],
  ] as Cell[][];
}

// --- DCF -----------------------------------------------------------------------------

function dcfSheet(dcf: Dcf) {
  if (dcf.value_mid == null) return [[bold("Discounted cash flow")], [text(dcf.method_note)]] as Cell[][];
  const last = dcf.years.length; // 10
  const start = 15; // the row of year 1
  const end = start + last - 1;
  const rows: Cell[][] = [
    [bold("Assumptions (change the blue ones)")],
    [text("Operating profit after tax (₹ crore)"), input(dcf.base_profit_cr, CRORE)],
    [text("Return on capital"), input(dcf.return_on_capital, PERCENT)],
    [text("Growth, first 5 years"), input(dcf.first_growth, PERCENT)],
    [text("Growth after year 10"), input(dcf.terminal_growth, PERCENT)],
    [text("Discount rate"), input(dcf.discount_rate, PERCENT)],
    [text("Debt (₹ crore)"), input(dcf.debt_cr, CRORE)],
    [text("Shares (crore)"), input(dcf.shares_cr, RUPEES)],
    [text("Share price (₹)"), input(dcf.price, RUPEES)],
    [],
    [text("New investment earns the return on capital, or the discount rate if that is higher.")],
    [text(`Beta ${dcf.beta.toFixed(2)}, cost of equity ${(dcf.cost_of_equity * 100).toFixed(1)}%`)],
    [],
    ["Year", "Growth", "Profit (₹ crore)", "Cash flow after reinvesting", "Value today (₹ crore)"].map(bold),
    ...dcf.years.map((year, i) => {
      const row = start + i;
      const nextGrowth = i === last - 1 ? "$B$5" : `B${row + 1}`; // reinvestment pays for next year's growth
      return [
        { value: year.year },
        i < 5
          ? formula("$B$4", year.growth, PERCENT)
          : formula(`$B$4+($B$5-$B$4)*(A${row}-5)/5`, year.growth, PERCENT),
        formula(`${i === 0 ? "$B$2" : `C${row - 1}`}*(1+B${row})`, year.profit_cr, CRORE),
        formula(`C${row}*(1-${nextGrowth}/MAX($B$3,$B$6))`, year.fcf_cr, CRORE),
        formula(`D${row}/(1+$B$6)^A${row}`, year.value_today_cr, CRORE),
      ] as Cell[];
    }),
    [],
  ];
  // The same sums as pipeline/dcf.py, so the saved answers match the formulas.
  const tenYears = dcf.years.reduce((sum, year) => sum + year.value_today_cr, 0);
  const later =
    (dcf.years[last - 1].fcf_cr * (1 + dcf.terminal_growth)) / (dcf.discount_rate - dcf.terminal_growth);
  const laterToday = later / (1 + dcf.discount_rate) ** last;
  const at = rows.length + 1;
  rows.push(
    [text("Value of the 10 years"), formula(`SUM(E${start}:E${end})`, tenYears, CRORE)],
    [text("Value of everything after"), formula(`D${end}*(1+B5)/(B6-B5)/(1+B6)^A${end}`, laterToday, CRORE)],
    [text("Less debt"), formula("-B7", -dcf.debt_cr, CRORE)],
    [bold("Value per share (₹)"), formula(`SUM(B${at}:B${at + 2})/B8`, dcf.value_mid, RUPEES)],
    [text("Share price against that value"), formula(`B9/B${at + 3}-1`, dcf.price / dcf.value_mid - 1, PERCENT)],
    [text("Share of value from after year 10"), formula(`B${at + 1}/(B${at}+B${at + 1})`, laterToday / (tenYears + laterToday), PERCENT)],
    [],
    [text(dcf.method_note)],
    [
      text(
        `Low and high on the website: ₹${Math.round(dcf.value_low)} and ₹${Math.round(dcf.value_high)}. They move the discount rate by 1 point and growth after year 10 by half a point.`,
      ),
    ],
  );
  return rows;
}

// --- The whole file --------------------------------------------------------------------

export async function makeWorkbook(ticker: string) {
  const sql = getDb();
  const [[company], years, peers, dcf] = await Promise.all([
    sql`
      select c.name, c.kind, c.sector, c.notes, s.*, s.as_of::text as day,
             v.fair_value_low, v.fair_value_mid, v.fair_value_high, v.method_note
      from companies c join snapshots s using (ticker) join valuation v using (ticker, as_of)
      where ticker = ${ticker} and c.covered
      order by s.as_of desc limit 1`,
    sql`
      select * from financials join ratios using (ticker, fiscal_year)
      where ticker = ${ticker} order by fiscal_year`,
    sql`
      select c.name, s.pe, s.ev_ebitda, s.pb, r.*
      from companies me
      join companies c on c.ticker = me.ticker or c.ticker = any(me.peer_group)
      join lateral (select * from snapshots where ticker = c.ticker order by as_of desc limit 1) s on true
      join lateral (select * from ratios where ticker = c.ticker order by fiscal_year desc limit 1) r on true
      where me.ticker = ${ticker} order by c.ticker <> me.ticker, c.name`,
    getDcf(ticker),
  ]);
  if (!company) return null;
  const kind = company.kind as Kind;

  const row = (label: string, cell: Cell) => [text(label), cell];
  const summary: Cell[][] = [
    [bold(company.name)],
    [text(`${ticker}, ${company.sector}. Prices as of ${company.day}.`)],
    [],
    row("Share price (₹)", input(company.price, RUPEES)),
    row("Market cap (₹ crore)", input(company.market_cap_cr, CRORE)),
    row("P/E (last four quarters)", input(company.pe, TIMES)),
    ...(isFinancial(kind) ? [] : [row("EV/EBITDA", input(company.ev_ebitda, TIMES))]),
    row("P/B", input(company.pb, TIMES)),
    row("Dividend yield", input(company.dividend_yield, "0.00%")),
    row("52-week high (₹)", input(company.high_52w, RUPEES)),
    row("52-week low (₹)", input(company.low_52w, RUPEES)),
    [],
    [bold("Fair value per share from peers (₹)")],
    row("Low", input(company.fair_value_low, CRORE)),
    row("Mid", input(company.fair_value_mid, CRORE)),
    row("High", input(company.fair_value_high, CRORE)),
    row(
      "Share price against mid",
      formula(
        `B4/B${isFinancial(kind) ? 14 : 15}-1`,
        company.fair_value_mid == null ? null : company.price / company.fair_value_mid - 1,
        PERCENT,
      ),
    ),
    [text(company.method_note)],
    [],
    ...(company.notes.length ? [[bold("Notes on this data")]] : []),
    ...company.notes.map((note: string) => [text(note)]),
    [],
    [text("Blue figures are typed in. Black figures are formulas. Source: Yahoo Finance via yfinance.")],
    [text("Educational project. Not investment advice.")],
  ];

  const sheets = [
    { sheet: "Summary", data: summary, columns: [{ width: 34 }, { width: 16 }] },
    {
      sheet: "Accounts and ratios",
      data: accountsSheet(kind, years as Row[], years[0].source as unknown as string),
      columns: [{ width: 34 }, ...years.map(() => ({ width: 13 }))],
      stickyRowsCount: 1,
    },
    {
      sheet: "Peers",
      data: peersSheet(kind, peers as (Row & { name: unknown })[]),
      columns: [{ width: 34 }, ...PEER_COLUMNS[kind].map(() => ({ width: 18 }))],
      stickyRowsCount: 1,
    },
    ...(dcf
      ? [{ sheet: "DCF", data: dcfSheet(dcf), columns: [{ width: 34 }, { width: 14 }, { width: 18 }, { width: 28 }, { width: 22 }] }]
      : []),
  ];
  return writeExcelFile(sheets).toBuffer();
}
