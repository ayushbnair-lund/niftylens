import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CompanySearch } from "@/components/CompanySearch";
import { getExampleList } from "@/lib/companies";

// Links to the saved example notes. These work even when the AI limit is used up.
async function Examples() {
  await connection(); // read the database on each visit, not when the site is built
  const examples = await getExampleList();
  if (examples.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="font-mono text-sm text-accent">Read an example note</h2>
      <ul className="mt-3 space-y-2">
        {examples.map((example) => (
          <li key={example.ticker}>
            <Link
              href={`/research/${encodeURIComponent(example.ticker)}`}
              className="block border border-line px-4 py-3 hover:border-accent"
            >
              {example.question}
              <span className="block text-sm text-muted">{example.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Home page ("/").
export default function HomePage() {
  return (
    <>
      <h1 className="text-3xl font-semibold">AI equity research for Indian stocks</h1>
      <p className="mt-3 text-muted">
        Pick an NSE-listed company, ask a question, and watch an AI agent look up the
        figures and write a short note. Every number is sourced and dated.
      </p>

      <Suspense>
        <Examples />
      </Suspense>

      <div className="mt-10">
        <CompanySearch />
      </div>
    </>
  );
}
