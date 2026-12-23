import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CompanyTable } from "@/components/CompanyTable";
import { getCompanies } from "@/lib/companies";

export const metadata: Metadata = { title: "Companies | NiftyLens" };

async function Companies() {
  await connection(); // read the database on each visit, not when the site is built
  return <CompanyTable companies={await getCompanies()} />;
}

// Every company in one table ("/companies"), to search, filter and sort.
export default function CompaniesPage() {
  return (
    <>
      <h1 className="text-4xl font-semibold tracking-tight">Companies</h1>
      <p className="mt-3 max-w-[65ch] text-muted">
        Click a heading to sort, or a company to research it.
      </p>
      <div className="mt-8">
        <Suspense fallback={<p className="text-muted">Loading companies...</p>}>
          <Companies />
        </Suspense>
      </div>
    </>
  );
}
