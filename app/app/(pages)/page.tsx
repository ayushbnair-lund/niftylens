import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AskBox } from "@/components/home/AskBox";
import { DitherRidges } from "@/components/shared/DitherRidges";
import { MarketMap } from "@/components/home/MarketMap";
import { RecentRuns } from "@/components/home/RecentRuns";
import { Skeleton } from "@/components/shared/Skeleton";
import { SuggestedQuestions } from "@/components/home/SuggestedQuestions";
import { getCompanies, getCompanyList, getHills, getPriceDate } from "@/lib/data/companies";

export const metadata: Metadata = { title: "Dashboard" };

// A question picked on the front page comes along as ?q= and is already typed in.
async function Ask({ searchParams }: PageProps<"/app">) {
  const [{ q }, companies] = await Promise.all([searchParams, getCompanyList()]);
  const start = typeof q === "string" ? q.slice(0, 300) : "";
  return <AskBox key={start} companies={companies} start={start} autoFocus={start !== ""} />;
}

async function Hills() {
  await connection();
  return <DitherRidges hills={await getHills()} className="arrive absolute inset-0 size-full" />;
}

async function Market() {
  await connection();
  const [companies, date] = await Promise.all([getCompanies(), getPriceDate()]);
  // Only the largest: with more, the tiles get too small to read or tap.
  const rows = companies.sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0)).slice(0, 45);
  return <MarketMap rows={rows} day={date.replace(/ \d{4}$/, "")} />;
}

// The app's first page ("/app").
export default function DashboardPage(props: PageProps<"/app">) {
  return (
    <>
      <section className="relative -mx-4 -mt-8 px-4 pb-10 pt-14 sm:-mx-6 sm:-mt-10 sm:px-6 sm:pb-14 sm:pt-20">
        {/* The hills fade out at the bottom, into the page. */}
        <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(#000_55%,transparent)]">
          <Suspense>
            <Hills />
          </Suspense>
        </div>
        <div className="relative mx-auto max-w-2xl text-center">
          <h1 className="text-balance text-4xl [text-shadow:0_0_12px_#08090a,0_0_28px_#08090a] sm:text-5xl">What do you want to know?</h1>
          <div className="mt-8 min-h-28 text-left">
            <Suspense fallback={<div className="h-[3.75rem] rounded-full bg-surface" />}>
              <Ask {...props} />
            </Suspense>
          </div>
        </div>
      </section>
      <section id="examples" aria-label="Questions to start with">
        <SuggestedQuestions />
      </section>
      <section className="mt-14">
        <Suspense fallback={<Skeleton label="Loading the market map" bars={["h-12 w-56", "aspect-[36/94] sm:aspect-[124/60]"]} />}>
          <Market />
        </Suspense>
      </section>
      <section className="mt-14">
        <RecentRuns />
      </section>
    </>
  );
}
