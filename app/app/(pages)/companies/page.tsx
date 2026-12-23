import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CompanyTable } from "@/components/companies/CompanyTable";
import { Skeleton } from "@/components/shared/Skeleton";
import { getCompanies, getDataStatus } from "@/lib/data/companies";

export const metadata: Metadata = {
  title: "Companies",
  description: "Compare the Nifty 50 companies NiftyLens covers by size, valuation, returns and growth.",
};

async function Companies() {
  await connection(); // read the database on each visit, not when the site is built
  const [companies, { date }] = await Promise.all([getCompanies(), getDataStatus()]);
  return <CompanyTable companies={companies} day={date.replaceAll(" ", "-").toLowerCase()} />;
}

// Every company in one table ("/app/companies"), to search, filter and sort.
export default function CompaniesPage() {
  return (
    <>
      <h1 className="text-3xl sm:text-4xl">Companies</h1>
      <div className="mt-6">
        <Suspense fallback={<Skeleton label="Loading companies" bars={["h-11", "h-8", "h-[36rem]"]} />}>
          <Companies />
        </Suspense>
      </div>
    </>
  );
}
