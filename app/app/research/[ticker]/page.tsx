import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PriceChart } from "@/components/PriceChart";
import { ValueRanges } from "@/components/ValueRanges";
import { FinancialCharts } from "@/components/FinancialCharts";
import { DcfSection } from "@/components/DcfSection";
import { PeerTable } from "@/components/PeerTable";
import { Skeleton } from "@/components/Skeleton";
import { SideNav } from "@/components/SideNav";
import { ResearchAgent } from "@/components/ResearchAgent";
import { getChartYears, getCompany, getOverview, getPrices } from "@/lib/companies";
import { getDcf } from "@/lib/dcf";
import { getDocuments } from "@/lib/documents";
import { crore, niceDate, percent, rupees, signedPercent, times } from "@/lib/format";
import { getExample } from "@/lib/runs";
import { comparePeers } from "@/lib/tools";

// The browser tab title, e.g. "Titan Company | NiftyLens".
export async function generateMetadata({ params }: PageProps<"/app/research/[ticker]">): Promise<Metadata> {
  const company = await getCompany(decodeURIComponent((await params).ticker).toUpperCase());
  return { title: company?.name ?? "Not covered" };
}

// Research page. [ticker] in the folder name is a blank that the web address
// fills in, so this one file serves /app/research/TITAN.NS and every other company.
export default function ResearchPage({ params, searchParams }: PageProps<"/app/research/[ticker]">) {
  // The company is only known when someone visits, so Next.js needs something
  // to show while it reads the database.
  return (
    <Suspense fallback={<Skeleton label="Loading the company" bars={["h-12 w-72", "h-20", "h-12", "h-72"]} />}>
      {Promise.all([params, searchParams]).then(([{ ticker }, { q }]) => (
        <Research
          key={`${ticker} ${q}`}
          ticker={decodeURIComponent(ticker).toUpperCase()}
          asked={typeof q === "string" ? q.trim().slice(0, 300) : ""}
        />
      ))}
    </Suspense>
  );
}

async function Research({ ticker, asked }: { ticker: string; asked: string }) {
  const company = await getCompany(ticker);
  if (!company) {
    return (
      <>
        <h1 className="text-2xl font-semibold">That company isn&apos;t covered</h1>
        <p className="mt-3 text-muted">
          <Link href="/app/companies" className="text-accent underline">
            See the companies you can research
          </Link>
        </p>
      </>
    );
  }

  const [years, peers, example, dcf, documents, overview, prices] = await Promise.all([
    getChartYears(ticker),
    comparePeers(ticker),
    getExample(ticker, asked),
    getDcf(ticker),
    getDocuments(ticker),
    getOverview(ticker),
    getPrices(ticker),
  ]);
  const lender = company.kind === "lender";
  // The latest close against the one before it.
  const [before, last] = prices.slice(-2);
  const dayChange = last ? last.close / before.close - 1 : null;
  const latest = years.at(-1);

  const figures: [string, string | null][] = overview
    ? [
        ["Market cap", overview.market_cap_cr && crore(overview.market_cap_cr)],
        ["P/E", overview.pe && times(overview.pe)],
        ["P/B", overview.pb && times(overview.pb)],
        [`ROE, ${latest?.year ?? "last year"}`, latest?.roe != null ? percent(latest.roe) : null],
        [
          `${lender ? "Net interest" : "EBITDA"} margin, ${latest?.year ?? "last year"}`,
          latest?.margin != null ? percent(latest.margin) : null,
        ],
      ].map(([name, value]) => [name as string, (value || null) as string | null])
    : [];

  // Links to the sections further down, because the page is long.
  const sections = [
    ["#price", "Price"],
    ["#valuation", "Valuation"],
    ["#financials", "Financials"],
    ...("error" in peers ? [] : [["#peers", "Peers"]]),
    ...(dcf?.value_mid != null ? [["#dcf", "DCF"]] : []),
    ...(documents.length > 0 ? [["#documents", "Documents"]] : []),
  ];

  return (
    <div className="gap-x-16 xl:grid xl:grid-cols-[minmax(0,1fr)_9rem] print:block">
      <div className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <p className="font-mono text-sm text-muted">
              {ticker} · {company.sector}
            </p>
            <h1 className="mt-1 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
              {company.name}
            </h1>
          </div>
          {overview && (
            <div className="sm:text-right">
              <p className="font-mono text-3xl font-medium tracking-tight">{rupees(overview.price)}</p>
              <p className="text-xs text-muted">
                {dayChange != null && (
                  <span className="tabular-nums">{signedPercent(dayChange)} on the day, </span>
                )}
                {niceDate(overview.day)}
              </p>
            </div>
          )}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-4 sm:grid-cols-5 print:grid-cols-5">
          {figures.map(([name, value]) => (
            <div key={name}>
              <dt className="text-xs text-muted">{name}</dt>
              <dd className="mt-1 font-mono">{value ?? "n/a"}</dd>
            </div>
          ))}
        </dl>

        <nav
          aria-label="On this page"
          className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted xl:hidden print:hidden"
        >
          {sections.map(([href, label]) => (
            <a key={href} href={href} className="transition-colors hover:text-foreground">
              {label}
            </a>
          ))}
        </nav>

        <ResearchAgent ticker={ticker} kind={company.kind} asked={asked} example={example} />

        <PriceChart prices={prices} />
        {overview && <ValueRanges overview={overview} dcf={dcf} />}
        <FinancialCharts years={years} lender={lender} />
        {"error" in peers ? null : <PeerTable data={peers} />}

        {dcf?.value_mid != null && <DcfSection dcf={dcf} />}

        <p className="mt-8 print:hidden">
          <a
            href={`/api/export/${encodeURIComponent(ticker)}`}
            className="inline-block rounded-full border border-line-strong px-4 py-2 text-sm transition-colors hover:border-accent"
          >
            Download these figures as Excel
          </a>
        </p>

        {documents.length > 0 && (
          <section id="documents" className="mt-12 break-inside-avoid">
            <h2 className="text-lg font-semibold tracking-tight">Company documents the agent can search</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              {documents.map((document) => (
                <li key={document.url}>
                  <a
                    href={document.url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-foreground"
                  >
                    {document.title}
                  </a>{" "}
                  ({document.pages} pages, PDF)
                </li>
              ))}
            </ul>
          </section>
        )}

        {company.notes.length > 0 && (
          <section className="mt-12">
            <h2 className="text-lg font-semibold tracking-tight">Notes on this data</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              {company.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <SideNav sections={[["#ask", "Ask"], ...sections]} />
    </div>
  );
}
