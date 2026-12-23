import Link from "next/link";
import { Suspense } from "react";
import { FinancialCharts } from "@/components/FinancialCharts";
import { DcfSection } from "@/components/DcfSection";
import { PeerTable } from "@/components/PeerTable";
import { ResearchAgent } from "@/components/ResearchAgent";
import { getChartYears, getCompany } from "@/lib/companies";
import { getDcf } from "@/lib/dcf";
import { getDocuments } from "@/lib/documents";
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

  const [years, peers, example, dcf, documents] = await Promise.all([
    getChartYears(ticker),
    comparePeers(ticker),
    getExample(ticker),
    getDcf(ticker),
    getDocuments(ticker),
  ]);

  return (
    <>
      <p className="font-mono text-sm text-muted">
        {ticker} · {company.sector}
      </p>
      <h1 className="mt-1 text-3xl font-semibold">{company.name}</h1>

      <ResearchAgent ticker={ticker} example={example} />

      <FinancialCharts years={years} lender={company.kind === "lender"} />
      {"error" in peers ? null : <PeerTable data={peers} />}

      {dcf && <DcfSection dcf={dcf} />}

      <p className="mt-8 print:hidden">
        <a
          href={`/api/export/${encodeURIComponent(ticker)}`}
          className="inline-block border border-line px-4 py-2 text-sm hover:border-accent"
        >
          Download these figures as Excel
        </a>
      </p>

      {documents.length > 0 && (
        <section className="mt-12 break-inside-avoid">
          <h2 className="font-mono text-sm text-accent">Company documents the agent can search</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            {documents.map((document) => (
              <li key={document.url}>
                <a href={document.url} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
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
