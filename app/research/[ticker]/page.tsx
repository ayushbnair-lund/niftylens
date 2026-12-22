import Link from "next/link";
import { Suspense } from "react";
import { FinancialCharts } from "@/components/FinancialCharts";
import { PeerTable } from "@/components/PeerTable";
import { ResearchAgent } from "@/components/ResearchAgent";
import { getChartYears, getCompany } from "@/lib/companies";
import { getExample } from "@/lib/runs";
import { comparePeers } from "@/lib/tools";

// Research page. [ticker] in the folder name is a blank that the web address
// fills in, so this one file serves /research/TITAN.NS and every other company.
export default function ResearchPage({ params }: PageProps<"/research/[ticker]">) {
  // The company is only known when someone visits, so Next.js needs something
  // to show while it reads the database.
  return (
    <Suspense fallback={<p className="text-muted">Loading...</p>}>
      {params.then(({ ticker }) => (
        <Research ticker={decodeURIComponent(ticker).toUpperCase()} />
      ))}
    </Suspense>
  );
}

async function Research({ ticker }: { ticker: string }) {
  const company = await getCompany(ticker);
  if (!company) {
    return (
      <>
        <h1 className="text-2xl font-semibold">That company isn&apos;t covered</h1>
        <p className="mt-3 text-muted">
          <Link href="/" className="text-accent underline">
            See the companies you can research
          </Link>
        </p>
      </>
    );
  }

  const [years, peers, example] = await Promise.all([
    getChartYears(ticker),
    comparePeers(ticker),
    getExample(ticker),
  ]);

  return (
    <>
      <p className="font-mono text-sm text-muted">
        {ticker} · {company.sector}
      </p>
      <h1 className="mt-1 text-3xl font-semibold">{company.name}</h1>

      <ResearchAgent ticker={ticker} example={example} />

      <FinancialCharts years={years} />
      {"error" in peers ? null : <PeerTable data={peers} />}

      {company.notes.length > 0 && (
        <section className="mt-12">
          <h2 className="font-mono text-sm text-accent">Notes on this data</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            {company.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
