import Link from "next/link";
import { Change } from "@/components/shared/Change";
import { Sparkline } from "@/components/charts/Sparkline";
import type { ChartYear, Overview, PricePoint } from "@/lib/data/companies";
import { type Kind, isFinancial } from "@/lib/kinds";
import { companyLink } from "@/lib/links";
import { crore, niceDate, percent, rupees, times } from "@/lib/format";

// The left pane of the research screen: which company this is, and its key figures.
// On a small screen it shrinks to a strip at the top.

export function CompanyPane({
  company,
  overview,
  prices,
  latest,
}: {
  company: { ticker: string; name: string; sector: string; kind: Kind };
  overview?: Overview;
  prices: PricePoint[];
  latest?: ChartYear;
}) {
  const [before, last] = prices.slice(-2);
  const yearAgo = prices.slice(-250);
  const stats: [string, string | null][] = overview
    ? [
        ["Market cap", overview.market_cap_cr ? crore(overview.market_cap_cr) : null],
        ["P/E", overview.pe ? times(overview.pe) : null],
        [`ROE, ${latest?.year ?? "last year"}`, latest?.roe != null ? percent(latest.roe) : null],
        overview.debt_to_equity == null && isFinancial(company.kind)
          ? ["Equity to assets", overview.equity_to_assets != null ? percent(overview.equity_to_assets) : null]
          : ["Debt to equity", overview.debt_to_equity != null ? `${overview.debt_to_equity.toFixed(2)}x` : null],
      ]
    : [];
  return (
    <div className="flex items-end justify-between gap-4 xl:block print:block">
      <div className="min-w-0">
        <p className="truncate text-xs text-muted">
          <span className="font-mono">{company.ticker}</span>
          <span className="ml-2 hidden sm:inline xl:mt-1 xl:ml-0 xl:block">{company.sector}</span>
        </p>
        <h1 className="mt-1 text-balance text-2xl leading-[1.05] xl:text-[1.75rem]">{company.name}</h1>
      </div>
      {overview && (
        <div className="shrink-0 text-right xl:mt-5 xl:text-left print:text-left">
          <p className="font-mono text-xl tracking-tight xl:text-2xl">{rupees(overview.price)}</p>
          <p className="text-xs text-muted">
            <Change value={last ? last.close / before.close - 1 : null} />
            <span className="hidden xl:inline print:inline"> on {niceDate(overview.day)}</span>
          </p>
        </div>
      )}
      <div className="hidden xl:block print:block">
        <Sparkline
          values={yearAgo.map((point) => point.close)}
          label={yearAgo.length > 1 ? `Share price over a year, from ${rupees(yearAgo[0].close)} to ${rupees(yearAgo[yearAgo.length - 1].close)}` : ""}
          className="mt-4 h-14 w-full print:hidden"
        />
        <p className="mt-1 text-[11px] text-faint print:hidden">Last 12 months</p>
        <dl className="mt-5 divide-y divide-line border-y border-line text-sm print:grid print:grid-cols-4 print:divide-y-0">
          {stats.map(([name, value]) => (
            <div key={name} className="py-2.5">
              <dt className="text-xs text-muted">{name}</dt>
              <dd className="mt-0.5 font-mono">{value ?? "n/a"}</dd>
            </div>
          ))}
        </dl>
        <Link
          href={companyLink(company.ticker)}
          className="mt-5 block rounded-full border border-line-strong px-4 py-2 text-center text-sm transition-colors hover:border-faint hover:bg-surface print:hidden"
        >
          Open company profile
        </Link>
      </div>
    </div>
  );
}
