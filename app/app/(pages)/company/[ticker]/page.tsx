import { ArrowUpRight, FileSpreadsheet, FileText, MessageCircleQuestion } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Change } from "@/components/shared/Change";
import { About } from "@/components/company/About";
import { ProfileTabs } from "@/components/company/ProfileTabs";
import { Statements } from "@/components/company/Statements";
import { DcfSection } from "@/components/charts/DcfSection";
import { FootballField } from "@/components/charts/FootballField";
import { PeerTable } from "@/components/charts/PeerTable";
import { PriceChart } from "@/components/charts/PriceChart";
import { Skeleton } from "@/components/shared/Skeleton";
import { YearChart, type ChartFormat } from "@/components/charts/YearChart";
import { NotCovered } from "@/components/shared/NotCovered";
import { getCompany, getFullYears, getOverview, getPrices } from "@/lib/data/companies";
import { getDcf } from "@/lib/data/dcf";
import { getDocuments } from "@/lib/agent/documents";
import { crore, niceDate, percent, rupees, times } from "@/lib/format";
import { type Kind } from "@/lib/kinds";
import { companyLink, researchLink } from "@/lib/links";
import { comparePeers } from "@/lib/agent/tools";

type Props = PageProps<"/app/company/[ticker]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const company = await getCompany(decodeURIComponent((await params).ticker).toUpperCase());
  if (!company) return { title: "Not covered yet" };
  return {
    title: company.name,
    description: `${company.name}: share price, yearly accounts, ratios, peers and valuation, each with its source and date.`,
  };
}

const RATIOS: Record<Kind, [key: string, title: string, format: ChartFormat][]> = {
  company: [
    ["revenue_growth", "Revenue growth", "percent"],
    ["pat_growth", "Net profit growth", "percent"],
    ["ebitda_margin", "EBITDA margin", "percent"],
    ["net_margin", "Net margin", "percent"],
    ["roe", "Return on equity (ROE)", "percent"],
    ["roce", "Return on capital employed (ROCE)", "percent"],
    ["fcf_margin", "Free cash flow margin", "percent"],
    ["debt_to_equity", "Debt to equity", "times"],
    ["asset_turnover", "Asset turnover", "times"],
  ],
  bank: [
    ["nii_growth", "Net interest income growth", "percent"],
    ["loan_growth", "Loan growth", "percent"],
    ["pat_growth", "Net profit growth", "percent"],
    ["nim", "Net interest margin, on all assets", "percent"],
    ["roa", "Return on assets (ROA)", "percent"],
    ["roe", "Return on equity (ROE)", "percent"],
    ["equity_to_assets", "Equity to assets", "percent"],
  ],
  nbfc: [
    ["revenue_growth", "Total income growth", "percent"],
    ["loan_growth", "Loan growth", "percent"],
    ["pat_growth", "Net profit growth", "percent"],
    ["nim", "Net interest margin, on all assets", "percent"],
    ["net_margin", "Net margin", "percent"],
    ["roa", "Return on assets (ROA)", "percent"],
    ["roe", "Return on equity (ROE)", "percent"],
    ["equity_to_assets", "Equity to assets", "percent"],
    ["debt_to_equity", "Debt to equity", "times"],
  ],
  insurer: [
    ["revenue_growth", "Total income growth", "percent"],
    ["pat_growth", "Net profit growth", "percent"],
    ["net_margin", "Net margin", "percent"],
    ["claims_to_income", "Claims and benefits, share of income", "percent"],
    ["roa", "Return on assets (ROA)", "percent"],
    ["roe", "Return on equity (ROE)", "percent"],
    ["equity_to_assets", "Equity to assets", "percent"],
  ],
};

// A company's profile ("/app/company/TITAN.NS"): price, accounts, ratios, peers,
// valuation and documents. No AI is used here.
export default function CompanyPage({ params }: Props) {
  return (
    <Suspense fallback={<Skeleton label="Loading the company" bars={["h-20 w-72", "h-80", "h-12", "h-64"]} />}>
      {params.then(({ ticker }) => <Profile ticker={decodeURIComponent(ticker).toUpperCase()} />)}
    </Suspense>
  );
}

async function Profile({ ticker }: { ticker: string }) {
  const company = await getCompany(ticker);
  if (!company) return <NotCovered ticker={ticker} link={companyLink} />;
  const [overview, prices, years, peers, dcf, documents] = await Promise.all([
    getOverview(ticker),
    getPrices(ticker),
    getFullYears(ticker),
    comparePeers(ticker),
    getDcf(ticker),
    getDocuments(ticker),
  ]);
  const { name, kind } = company;
  const latest = years.at(-1);
  const [before, last] = prices.slice(-2);

  const ask = (
    <Link
      href={researchLink(ticker)}
      className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110 active:scale-[0.98]"
    >
      <MessageCircleQuestion aria-hidden="true" className="size-[18px]" />
      Ask the agent about {name}
    </Link>
  );

  const show = (value: number | null | undefined, text: (value: number) => string) => (value == null ? "n/a" : text(value));
  const ratio = (key: string) => latest?.figures[key];
  const inTimes = (value: number) => `${value.toFixed(2)}x`;
  const extras: Record<Kind, [string, string][]> = {
    company: [
      ["EV/EBITDA", show(overview?.ev_ebitda, times)],
      ["EBITDA margin", show(ratio("ebitda_margin"), percent)],
      ["Return on equity", show(ratio("roe"), percent)],
      ["Debt to equity", show(ratio("debt_to_equity"), inTimes)],
    ],
    bank: [
      ["Net interest margin", show(ratio("nim"), percent)],
      ["Return on assets", show(ratio("roa"), percent)],
      ["Return on equity", show(ratio("roe"), percent)],
      ["Equity to assets", show(ratio("equity_to_assets"), percent)],
    ],
    nbfc: [
      ["Net interest margin", show(ratio("nim"), percent)],
      ["Return on assets", show(ratio("roa"), percent)],
      ["Return on equity", show(ratio("roe"), percent)],
      ["Debt to equity", show(ratio("debt_to_equity"), inTimes)],
    ],
    insurer: [
      ["Net margin", show(ratio("net_margin"), percent)],
      ["Claims, share of income", show(ratio("claims_to_income"), percent)],
      ["Return on equity", show(ratio("roe"), percent)],
      ["Equity to assets", show(ratio("equity_to_assets"), percent)],
    ],
  };
  const stats: [string, string][] = overview
    ? [
        ["Market cap", show(overview.market_cap_cr, crore)],
        ["52-week range", overview.low_52w && overview.high_52w ? `${rupees(overview.low_52w)} to ${rupees(overview.high_52w)}` : "n/a"],
        ["Dividend yield", show(overview.dividend_yield, percent)],
        ["P/E", show(overview.pe, times)],
        ["P/B", show(overview.pb, times)],
        ...extras[kind],
      ]
    : [];

  const tabs = [
    {
      id: "overview",
      label: "Overview",
      content: (
        <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div>
            {company.about && <About text={company.about} />}
            {company.notes.length > 0 && (
              <section className="mt-8 max-w-[68ch]">
                <h2 className="font-semibold tracking-tight">About this data</h2>
                <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-6 text-muted marker:text-faint">
                  {company.notes.map((note) => <li key={note}>{note}</li>)}
                </ul>
              </section>
            )}
          </div>
          <dl className="h-fit divide-y divide-line border-y border-line text-sm">
            {stats.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-2.5">
                <dt className="text-muted">{label}</dt>
                <dd className="text-right font-mono">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ),
    },
    {
      id: "financials",
      label: "Financials",
      content: (
        <>
          <Statements years={years} kind={kind} />
          <p className="mt-3 text-xs text-muted">Source: {latest?.source}.</p>
        </>
      ),
    },
    {
      id: "ratios",
      label: "Ratios",
      content: (
        <div className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {RATIOS[kind].map(([key, title, format]) => (
            <YearChart key={key} title={title} format={format} data={years.map(({ year, figures }) => ({ year, value: figures[key] }))} />
          ))}
        </div>
      ),
    },
    {
      id: "peers",
      label: "Peers",
      content: "error" in peers ? <p className="text-muted">No peer comparison for this company.</p> : <PeerTable data={peers} />,
    },
    {
      id: "valuation",
      label: "Valuation",
      content: (
        <div className="grid gap-x-14 gap-y-12 2xl:grid-cols-2">
          {overview && <FootballField overview={overview} dcf={dcf} />}
          {dcf?.value_mid != null && <DcfSection dcf={dcf} />}
        </div>
      ),
    },
    {
      id: "filings",
      label: "Filings",
      content:
        documents.length === 0 ? (
          <p className="max-w-[60ch] text-muted">
            There are no earnings calls or annual reports to search for {name} yet, so the agent answers from its figures.
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">The agent can search all of these. Each opens the original PDF.</p>
            <ul className="mt-4 max-w-3xl divide-y divide-line border-y border-line">
              {documents.map((document) => (
                <li key={document.url}>
                  <a href={document.url} target="_blank" rel="noreferrer" className="flex items-center gap-4 px-1 py-3.5 transition-colors hover:bg-raise">
                    <FileText aria-hidden="true" strokeWidth={1.75} className="size-5 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">{document.title}</span>
                    <span className="shrink-0 font-mono text-xs text-muted">{document.pages} pages</span>
                    <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-faint" />
                  </a>
                </li>
              ))}
            </ul>
          </>
        ),
    },
  ];

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <p className="text-sm text-muted">
            <span className="font-mono">{ticker}</span> <span className="ml-2">{company.sector}</span>
          </p>
          <h1 className="mt-1.5 text-balance text-4xl sm:text-5xl">{name}</h1>
          {overview && (
            <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
              <span className="font-mono text-2xl tracking-tight">{rupees(overview.price)}</span>
              <Change value={last ? last.close / before.close - 1 : null} />
              <span className="text-sm text-muted">on {niceDate(overview.day)}</span>
            </p>
          )}
        </div>
        <a
          href={`/api/export/${encodeURIComponent(ticker)}`}
          download
          className="inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm transition-colors hover:border-faint hover:bg-surface print:hidden"
        >
          <FileSpreadsheet aria-hidden="true" strokeWidth={1.75} className="size-[18px] text-muted" />
          Download these figures as Excel
        </a>
      </header>
      <div className="mt-8">
        <PriceChart prices={prices} />
      </div>
      <ProfileTabs tabs={tabs} action={ask} />
      {/* On smaller screens the button floats above the phone tabs instead. */}
      <div className="pointer-events-none sticky bottom-[4.75rem] z-10 mt-10 flex justify-center md:bottom-5 lg:hidden print:hidden">
        <div className="pointer-events-auto rounded-full shadow-2xl shadow-black">{ask}</div>
      </div>
    </>
  );
}
