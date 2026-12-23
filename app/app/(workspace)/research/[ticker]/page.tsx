import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FinancialCharts } from "@/components/charts/FinancialCharts";
import { FootballField } from "@/components/charts/FootballField";
import { PeerTable } from "@/components/charts/PeerTable";
import { CompanyPane } from "@/components/research/CompanyPane";
import { Workspace } from "@/components/research/Workspace";
import { Skeleton } from "@/components/shared/Skeleton";
import { getChartYears, getCompany, getOverview, getPrices } from "@/lib/data/companies";
import { getDcf } from "@/lib/data/dcf";
import { getExample, getSharedRun } from "@/lib/agent/runs";
import { comparePeers } from "@/lib/agent/tools";

type Props = PageProps<"/app/research/[ticker]">;

// The browser tab title, e.g. "Titan Company | NiftyLens".
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const company = await getCompany(decodeURIComponent((await params).ticker).toUpperCase());
  if (!company) return { title: "Not covered" };
  return {
    title: `Research ${company.name}`,
    description: `Ask an AI agent about ${company.name}. It looks up the accounts, peers and filings, and gives a source for every number.`,
  };
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// The research screen. [ticker] in the folder name is a blank that the web address
// fills in, so this one file serves /app/research/TITAN.NS and every other company.
// ?q= asks a question straight away, and ?run= opens a shared answer. Adding &live=1
// to a question skips the saved example, so you watch the agent work it out.
export default function ResearchPage({ params, searchParams }: Props) {
  // The company is only known when someone visits, so Next.js needs something
  // to show while it reads the database.
  return (
    <main id="main" className="flex flex-1 flex-col">
      <Suspense
        fallback={
          <div className="grid gap-6 p-6 xl:grid-cols-[13rem_1fr_23rem]">
            <Skeleton label="Loading the company" bars={["h-8 w-40", "h-16", "h-48"]} />
            <Skeleton label="Loading the conversation" bars={["h-10 w-2/3", "h-14", "h-14", "h-14"]} />
            <Skeleton label="Loading the charts" bars={["h-8", "h-44", "h-44"]} />
          </div>
        }
      >
        {Promise.all([params, searchParams]).then(([{ ticker }, { q, run, live }]) => (
          <Research
            key={`${ticker} ${q} ${run}`}
            ticker={decodeURIComponent(ticker).toUpperCase()}
            asked={text(q).slice(0, 300)}
            run={text(run)}
            live={text(live) === "1"}
          />
        ))}
      </Suspense>
    </main>
  );
}

async function Research({ ticker, asked, run, live }: { ticker: string; asked: string; run: string; live: boolean }) {
  const company = await getCompany(ticker);
  if (!company) {
    return (
      <div className="px-4 py-10 sm:px-6">
        <h1 className="text-3xl">That company isn&apos;t covered</h1>
        <p className="mt-3 max-w-[60ch] text-muted">
          NiftyLens covers most of the Nifty 50. A few are left out because their public data is incomplete or wrong.
        </p>
        <Link href="/app/companies" className="mt-6 inline-block rounded-full border border-line-strong px-4 py-2 text-sm transition-colors hover:border-faint">
          Browse companies
        </Link>
      </div>
    );
  }

  const [years, peers, example, shared, dcf, overview, prices] = await Promise.all([
    getChartYears(ticker),
    comparePeers(ticker),
    getExample(ticker, asked),
    run ? getSharedRun(ticker, run) : undefined,
    getDcf(ticker),
    getOverview(ticker),
    getPrices(ticker),
  ]);
  return (
    <Workspace
      company={{ ticker, name: company.name, kind: company.kind }}
      asked={asked}
      example={example}
      run={run}
      live={live}
      shared={shared}
      profile={<CompanyPane company={company} overview={overview} prices={prices} latest={years.at(-1)} />}
      charts={<FinancialCharts years={years} lender={company.kind === "lender"} />}
      peers={"error" in peers ? <p className="text-sm text-muted">No peer comparison for this company.</p> : <PeerTable data={peers} />}
      valuation={overview ? <FootballField overview={overview} dcf={dcf} /> : null}
    />
  );
}
