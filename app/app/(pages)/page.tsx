import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AskBox } from "@/components/AskBox";
import { ExampleQuestions } from "@/components/ExampleQuestions";
import { getCompanyList } from "@/lib/companies";

export const metadata: Metadata = { title: "Dashboard" };

async function Ask() {
  await connection(); // read the database on each visit, not when the site is built
  return <AskBox companies={await getCompanyList()} />;
}

// The app's first page ("/app").
export default function DashboardPage() {
  return (
    <>
      <section className="mx-auto max-w-2xl pt-6 text-center sm:pt-14">
        <h1 className="text-balance text-4xl sm:text-5xl">What do you want to know?</h1>
        <div className="mt-8 min-h-28 text-left">
          <Suspense fallback={<div className="h-[3.75rem] rounded-full bg-surface" />}>
            <Ask />
          </Suspense>
        </div>
      </section>
      <section className="mt-8">
        <h2 className="mb-4 font-medium">Questions to start with</h2>
        <ExampleQuestions />
      </section>
    </>
  );
}
