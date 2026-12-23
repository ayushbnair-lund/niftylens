import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AskBox } from "@/components/home/AskBox";
import { getCompanyList } from "@/lib/data/companies";

export const metadata: Metadata = { title: "New research" };

async function Ask() {
  await connection(); // read the database on each visit, not when the site is built
  return <AskBox companies={await getCompanyList()} autoFocus />;
}

// A clean start ("/app/research"): only the question box.
export default function NewResearchPage() {
  return (
    <section className="max-w-2xl">
      <h1 className="text-3xl sm:text-4xl">New research</h1>
      <p className="mt-3 text-muted">Name a company in your question, and the agent will look up its figures and documents.</p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-[3.75rem] rounded-full bg-surface" />}>
          <Ask />
        </Suspense>
      </div>
    </section>
  );
}
