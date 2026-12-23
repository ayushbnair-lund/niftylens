import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CompanyTable } from "@/components/CompanyTable";
import { Skeleton } from "@/components/Skeleton";
import { getCompanies } from "@/lib/companies";

export const metadata: Metadata = { title: "Companies" };

async function Companies() {
  await connection(); // read the database on each visit, not when the site is built
  return <CompanyTable companies={await getCompanies()} />;
}

// Every company in one table ("/app/companies"), to search, filter and sort.
export default function CompaniesPage() {
  return (
    <>
      <h1 className="text-4xl font-semibold tracking-tight">Companies</h1>
      <p className="mt-3 max-w-[65ch] text-muted">
        Click a heading to sort, or a company to research it.
      </p>
      <div className="mt-8">
        <Suspense fallback={<Skeleton label="Loading companies" bars={["h-12", "h-[36rem]"]} />}>
          <Companies />
        </Suspense>
      </div>
    </>
  );
}
