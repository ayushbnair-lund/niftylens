"use client"; // runs in the browser, because it reacts to typing

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Company } from "@/lib/companies";

// Search box on the home page. Loads the list once, then filters as you type.
export function CompanySearch() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [status, setStatus] = useState("Loading companies...");
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/companies")
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((list: Company[]) => {
        setCompanies(list);
        setStatus("");
      })
      .catch(() => setStatus("Couldn't load the companies. Please refresh the page."));
  }, []);

  const text = query.trim().toLowerCase();
  const matches = companies.filter((company) =>
    `${company.name} ${company.ticker} ${company.sector}`.toLowerCase().includes(text),
  );

  return (
    <div>
      <label htmlFor="search" className="font-mono text-sm text-accent">
        Pick a company
      </label>
      <input
        id="search"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by name, ticker or sector"
        autoComplete="off"
        className="mt-3 w-full border border-line bg-transparent px-4 py-3 placeholder:text-muted focus:border-accent focus:outline-none"
      />
      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {status ||
          (matches.length
            ? `${matches.length} ${matches.length === 1 ? "company" : "companies"}`
            : "No match. NiftyLens covers Nifty 50 companies, except banks, lenders and insurers.")}
      </p>
      <ul className="mt-3 grid gap-px sm:grid-cols-2">
        {matches.map((company) => (
          <li key={company.ticker}>
            <Link
              href={`/research/${encodeURIComponent(company.ticker)}`}
              className="flex h-full items-baseline justify-between gap-4 border border-line px-4 py-3 hover:border-accent"
            >
              <span>{company.name}</span>
              <span className="font-mono text-xs text-muted">
                {company.ticker.replace(".NS", "")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
