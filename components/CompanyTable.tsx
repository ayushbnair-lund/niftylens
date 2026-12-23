"use client"; // runs in the browser, because it reacts to typing and sorting

import Link from "next/link";
import { useState } from "react";
import type { CompanyRow } from "@/lib/companies";
import { researchLink } from "@/lib/links";
import { crore, percent, rupees, signedPercent, times } from "@/lib/format";

// The table on the Companies page. Typing or picking a sector filters
// the table, and clicking a column heading sorts it.

type SortKey = "name" | "price" | "market_cap_cr" | "pe" | "roe" | "vs_fair_value";

// "hide" drops the less important columns on small screens.
const COLUMNS: { key: SortKey; label: string; show: (value: number) => string; hide?: string }[] = [
  { key: "price", label: "Price", show: rupees },
  { key: "market_cap_cr", label: "Market cap", show: crore, hide: "hidden md:table-cell" },
  { key: "pe", label: "P/E", show: times },
  { key: "roe", label: "ROE", show: percent, hide: "hidden sm:table-cell" },
  { key: "vs_fair_value", label: "Price vs fair value", show: signedPercent },
];

export function CompanyTable({ companies }: { companies: CompanyRow[] }) {
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: "name", down: false });

  const sectors = [...new Set(companies.map((company) => company.sector))].sort();
  const text = query.trim().toLowerCase();
  const matches = companies
    .filter((company) => !sector || company.sector === sector)
    .filter((company) => `${company.name} ${company.ticker} ${company.sector}`.toLowerCase().includes(text))
    .sort((a, b) => {
      const [x, y] = [a[sort.key], b[sort.key]];
      if (x == null || y == null) return x == null ? (y == null ? 0 : 1) : -1; // missing figures go last
      const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
      return sort.down ? -order : order;
    });

  // The first click on a figure shows the highest first. A second click flips it.
  function sortBy(key: SortKey) {
    setSort((old) => (old.key === key ? { key, down: !old.down } : { key, down: key !== "name" }));
  }

  function heading(key: SortKey, label: string, style: string) {
    const active = sort.key === key;
    return (
      <th
        key={key}
        scope="col"
        aria-sort={active ? (sort.down ? "descending" : "ascending") : undefined}
        className={`py-2 font-normal ${style}`}
      >
        <button
          type="button"
          onClick={() => sortBy(key)}
          className={`transition-colors hover:text-foreground ${active ? "text-foreground" : ""}`}
        >
          {active && <span aria-hidden="true" className="text-accent">{sort.down ? "↓ " : "↑ "}</span>}
          {label}
        </button>
      </th>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          aria-label="Search companies"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name, ticker or sector"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-full border border-line-strong bg-surface px-5 py-3 transition-colors placeholder:text-muted hover:border-muted focus:border-accent focus:outline-none"
        />
        <select
          aria-label="Sector"
          value={sector}
          onChange={(event) => setSector(event.target.value)}
          className="rounded-full border border-line-strong bg-surface px-4 py-3 text-sm transition-colors hover:border-muted focus:border-accent focus:outline-none sm:w-56"
        >
          <option value="">All sectors</option>
          {sectors.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>

      <table className="mt-4 w-full text-right text-sm tabular-nums">
        <thead className="text-xs text-muted">
          <tr className="border-b border-line align-bottom">
            {heading("name", "Company", "text-left")}
            {COLUMNS.map(({ key, label, hide = "" }) => heading(key, label, `pl-3 ${hide}`))}
          </tr>
        </thead>
        <tbody>
          {matches.map((company) => (
            <tr key={company.ticker} className="relative border-b border-line transition-colors hover:bg-surface">
              <th scope="row" className="py-3 text-left font-normal">
                {/* The link covers the whole row, so you can click anywhere on it. */}
                <Link
                  href={researchLink(company.ticker)}
                  className="text-base after:absolute after:inset-0"
                >
                  {company.name}
                </Link>
                <span className="block text-xs text-muted">{company.sector}</span>
              </th>
              {COLUMNS.map(({ key, show, hide = "" }) => {
                const value = company[key] as number | null;
                return (
                  <td key={key} className={`whitespace-nowrap py-3 pl-3 font-mono text-[13px] ${value == null ? "text-muted" : ""} ${hide}`}>
                    {value == null ? "n/a" : show(value)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {matches.length === 0 && (
        <p className="mt-6 text-muted">
          No company matches. The site covers {companies.length} companies from the Nifty 50.
        </p>
      )}
      <p className="mt-3 text-xs text-muted">
        Fair value is the middle of a range based on what similar companies trade at. It isn&apos;t a price
        target. n/a means there is no fair figure, such as a P/E for a company making a loss.
      </p>
    </div>
  );
}
