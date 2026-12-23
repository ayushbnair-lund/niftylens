"use client"; // suggests companies as you type

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Company } from "@/lib/companies";
import { researchLink } from "@/lib/examples";

// The search box on the home page. It suggests companies as you type. You can use
// the arrow keys and Enter, or click.

const MOST = 6; // suggestions shown at once

export function CompanyPicker({ companies }: { companies: Company[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0); // the highlighted suggestion

  const text = query.trim().toLowerCase();
  // Names that start with what you typed come before names that only contain it.
  const rank = (company: Company) =>
    company.name.toLowerCase().startsWith(text) || company.ticker.toLowerCase().startsWith(text) ? 0 : 1;
  const matches = companies
    .filter((company) => `${company.name} ${company.ticker} ${company.sector}`.toLowerCase().includes(text))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, MOST);
  const showing = open && text !== "";

  function choose(company?: Company) {
    if (company) router.push(researchLink(company.ticker));
  }

  return (
    <div className="relative">
      <label htmlFor="company" className="text-sm text-muted">
        Find a company
      </label>
      <input
        id="company"
        role="combobox"
        aria-expanded={showing}
        aria-controls="company-list"
        aria-autocomplete="list"
        aria-activedescendant={showing && matches[active] ? `company-${active}` : undefined}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((old) => (old + step + matches.length) % Math.max(matches.length, 1));
          } else if (event.key === "Enter" && showing) {
            choose(matches[active]);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder="Titan, INFY, or a sector such as healthcare"
        autoComplete="off"
        className="mt-2 w-full border border-line bg-surface px-4 py-3.5 transition-colors placeholder:text-muted hover:border-muted focus:border-accent focus:outline-none"
      />
      {showing && (
        <ul
          id="company-list"
          role="listbox"
          aria-label="Companies"
          className="absolute inset-x-0 top-full z-20 mt-1 border border-line bg-surface shadow-lg shadow-black/60"
        >
          {matches.map((company, index) => (
            <li
              key={company.ticker}
              id={`company-${index}`}
              role="option"
              aria-selected={index === active}
              // Keeps the box focused, so the list is still open when the click lands.
              onPointerDown={(event) => event.preventDefault()}
              onPointerEnter={() => setActive(index)}
              onClick={() => choose(company)}
              className="flex cursor-pointer items-baseline justify-between gap-4 border-l-2 border-transparent px-4 py-2.5 aria-selected:border-accent aria-selected:bg-line"
            >
              <span>
                {company.name}
                <span className="ml-3 hidden text-xs text-muted sm:inline">{company.sector}</span>
              </span>
              <span className="font-mono text-xs text-muted">{company.ticker.replace(".NS", "")}</span>
            </li>
          ))}
          {matches.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted">
              Not covered. The site has {companies.length} of the Nifty 50.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
