import { MessageCircleQuestion } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Change } from "@/components/shared/Change";
import { CompanyPicker } from "@/components/compare/CompanyPicker";
import { CompareChart } from "@/components/compare/CompareChart";
import { MOST } from "@/components/compare/lines";
import { Skeleton } from "@/components/shared/Skeleton";
import { getCompanies, getCompanyList, getFullYears, type CompanyRow } from "@/lib/data/companies";
import { POPULAR } from "@/lib/data/examples";
import { crore, notCovered, percent, rupees, signedPercent, times } from "@/lib/format";
import { HEADLINES, type Kind } from "@/lib/kinds";
import { companyLink, compareLink, researchLink } from "@/lib/links";

export const metadata: Metadata = {
  title: "Compare",
  description: "Put two to four companies side by side: valuation, returns, margins, growth and debt.",
};

// Which figures to compare, and which way round is better. "better" is left out where
// neither is: a higher share price means nothing.
type Row = { key: Exclude<keyof CompanyRow, "ticker" | "name" | "sector" | "kind">; label: string; show: (value: number) => string; better?: "high" | "low"; sameKind?: boolean };
const ROWS: Row[] = [
  { key: "price", label: "Price", show: rupees },
  { key: "change", label: "Day change", show: signedPercent },
  { key: "market_cap_cr", label: "Market cap", show: crore },
  { key: "pe", label: "P/E", show: times, better: "low" },
  { key: "pb", label: "P/B", show: times, better: "low" },
  { key: "ev_ebitda", label: "EV/EBITDA", show: times, better: "low" },
  { key: "vs_fair_value", label: "Price vs peers", show: signedPercent, better: "low" },
  { key: "dividend_yield", label: "Dividend yield", show: percent, better: "high" },
  { key: "roe", label: "ROE", show: percent, better: "high" },
  { key: "roce", label: "ROCE", show: percent, better: "high" },
  { key: "margin", label: "Margin", show: percent, better: "high", sameKind: true },
  { key: "growth", label: "Growth", show: percent, better: "high", sameKind: true },
  { key: "profit_growth", label: "Profit growth", show: percent, better: "high" },
  { key: "debt_to_equity", label: "Debt to equity", show: (value) => `${value.toFixed(2)}x`, better: "low" },
];

const CHARTS: Record<Kind | "mixed", [key: string, title: string, times?: boolean][]> = {
  company: [["revenue_growth", "Revenue growth"], ["ebitda_margin", "EBITDA margin"], ["net_margin", "Net margin"], ["roe", "ROE"], ["roce", "ROCE"], ["debt_to_equity", "Debt to equity", true]],
  bank: [["nii_growth", "Net interest income growth"], ["nim", "Net interest margin, on all assets"], ["loan_growth", "Loan growth"], ["roe", "ROE"], ["roa", "ROA"], ["equity_to_assets", "Equity to assets"]],
  nbfc: [["revenue_growth", "Total income growth"], ["nim", "Net interest margin, on all assets"], ["loan_growth", "Loan growth"], ["roe", "ROE"], ["roa", "ROA"], ["debt_to_equity", "Debt to equity", true]],
  insurer: [["revenue_growth", "Total income growth"], ["net_margin", "Net margin"], ["claims_to_income", "Claims and benefits, share of income"], ["roe", "ROE"], ["roa", "ROA"], ["equity_to_assets", "Equity to assets"]],
  mixed: [["pat_growth", "Net profit growth"], ["roe", "ROE"]],
};

// Pairs worth looking at, for when nothing is picked yet.
const IDEAS = [
  { title: "Two Tata retailers", tickers: ["TITAN.NS", "TRENT.NS"] },
  { title: "IT services", tickers: ["TCS.NS", "INFY.NS", "HCLTECH.NS", "TECHM.NS"] },
  { title: "Big banks", tickers: ["ICICIBANK.NS", "SBIN.NS", "AXISBANK.NS", "KOTAKBANK.NS"] },
  { title: "Cars and tractors", tickers: ["MARUTI.NS", "M&M.NS"] },
];

export default function ComparePage({ searchParams }: PageProps<"/app/compare">) {
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Compare</h1>
      <Suspense fallback={<div className="mt-6"><Skeleton label="Loading the companies" bars={["h-11 w-96 max-w-full", "h-[28rem]"]} /></div>}>
        {searchParams.then(({ t }) => (
          <Comparison wanted={typeof t === "string" ? t.toUpperCase().split(",") : []} />
        ))}
      </Suspense>
    </>
  );
}

async function Comparison({ wanted }: { wanted: string[] }) {
  const [companies, names] = await Promise.all([getCompanies(), getCompanyList()]);
  // Only companies on the site, each once, in the order asked for.
  const tickers = [...new Set(wanted.map((ticker) => `${ticker.trim().replace(/\.NS$/, "")}.NS`))];
  const picked = tickers.flatMap((ticker) => companies.find((company) => company.ticker === ticker) ?? []).slice(0, MOST);
  // Asked for in the address, but not covered yet.
  const missing = names.filter((company) => company.instead && tickers.includes(company.ticker));
  const picker = <CompanyPicker companies={names} picked={picked.map(({ ticker, name, sector }) => ({ ticker, name, sector }))} />;

  const gaps = missing.map(({ ticker, name, instead }) => (
    <p key={ticker} role="status" className="mt-3 text-muted">{notCovered(name, (instead?.length ? instead : POPULAR).map((other) => other.name))}</p>
  ));

  if (picked.length < 2) {
    return (
      <>
        {gaps}
        <p className="mt-3 text-muted">{picked.length === 1 ? "Add at least one more company." : "Pick two to four companies to see them side by side."}</p>
        <div className="mt-6">{picker}</div>
        <h2 className="mt-12 text-sm text-muted">Or start with one of these</h2>
        <ul className="mt-3 grid max-w-3xl gap-3 sm:grid-cols-2">
          {IDEAS.map(({ title, tickers }) => {
            const list = tickers.flatMap((ticker) => companies.find((company) => company.ticker === ticker)?.name ?? []);
            return list.length < 2 ? null : (
              <li key={title}>
                <Link href={compareLink(tickers)} className="block h-full rounded-xl border border-line bg-raise p-4 transition-colors hover:border-line-strong hover:bg-surface">
                  {title}
                  <span className="mt-1 block text-sm text-muted">{list.join(", ")}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  const years = await Promise.all(picked.map((company) => getFullYears(company.ticker)));
  const mixed = new Set(picked.map((company) => company.kind)).size > 1;
  const kind = mixed ? "mixed" : picked[0].kind;
  const allYears = [...new Set(years.flatMap((list) => list.map((year) => year.year)))].sort();
  const label = (row: Row) =>
    row.key === "margin" ? (kind === "mixed" ? "Margin" : HEADLINES[kind].margin)
    : row.key === "growth" ? (kind === "mixed" ? "Growth" : HEADLINES[kind].growth)
    : row.label;
  const best = ({ key, better, sameKind }: Row) => {
    const values = picked.flatMap((company) => company[key] ?? []);
    if (!better || values.length < 2 || (sameKind && mixed)) return null;
    return better === "high" ? Math.max(...values) : Math.min(...values);
  };
  const rows = ROWS.filter((row) => picked.some((company) => company[row.key] != null));
  const [first, ...others] = picked.map((company) => company.name);
  const question = `Compare ${first} with ${others.join(" and ")} on growth, profitability and valuation.`;

  return (
    <>
      {gaps}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        {picker}
        <Link
          href={researchLink(picked[0].ticker, question)}
          className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 active:scale-[0.98]"
        >
          <MessageCircleQuestion aria-hidden="true" className="size-[18px]" />
          Ask the agent to compare these
        </Link>
      </div>

      <div className="relative mt-8 overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-right tabular-nums">
          <thead>
            <tr>
              <td className="sticky left-0 z-[1] border-b border-line-strong bg-background" />
              {picked.map((company) => (
                <th key={company.ticker} scope="col" className="min-w-28 border-b border-line-strong pb-3 pl-3 align-bottom font-semibold leading-5 sm:min-w-32 sm:pl-6">
                  <Link href={companyLink(company.ticker)} className="transition-colors hover:text-accent">{company.name}</Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const top = best(row);
              return (
                <tr key={row.key}>
                  <th scope="row" className="sticky left-0 z-[1] border-b border-line bg-background max-w-24 py-2.5 pr-2 text-left text-[13px] font-normal text-muted sm:max-w-none sm:pr-4 sm:text-sm">{label(row)}</th>
                  {picked.map((company) => {
                    const value = company[row.key];
                    const wins = value != null && value === top;
                    return (
                      <td key={company.ticker} className={`whitespace-nowrap border-b border-line py-2.5 pl-3 font-mono text-[13px] sm:pl-6 sm:text-sm ${value == null ? "text-faint" : ""}`}>
                        <span className={wins ? "rounded-md bg-surface-2 px-2 py-1 font-semibold" : ""}>
                          {row.key === "change" ? <Change value={value} /> : value == null ? "n/a" : row.show(value)}
                          {wins && <span className="sr-only"> (best)</span>}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 max-w-[80ch] text-xs leading-5 text-muted">
        Marked: the highest growth, margins, returns and yield, and the lowest multiples and debt. A low multiple can also mean
        people expect trouble, so the best figure isn&apos;t the same as the best company.
        {mixed && " These companies earn money in different ways, so their margins and growth aren't marked."}
      </p>

      <h2 className="mt-14 text-lg font-semibold tracking-tight">Over the years</h2>
      <div className="mt-5 grid gap-x-10 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
        {CHARTS[kind].map(([key, title, isTimes]) => (
          <CompareChart
            key={key}
            title={title}
            times={isTimes}
            names={picked.map((company) => company.name)}
            data={allYears.map((year) => ({
              year,
              values: years.map((list) => list.find((entry) => entry.year === year)?.figures[key] ?? null),
            }))}
          />
        ))}
      </div>
    </>
  );
}
