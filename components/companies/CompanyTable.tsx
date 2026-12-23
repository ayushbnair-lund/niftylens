"use client"; // runs in the browser, because it reacts to typing and sorting

import { Check, Columns3, Download } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DropdownMenu } from "radix-ui";
import { useState } from "react";
import { Change } from "@/components/shared/Change";
import type { CompanyRow } from "@/lib/data/companies";
import { POPULAR } from "@/lib/data/examples";
import { readQuestion, suggest } from "@/lib/browser/find-company";
import { crore, notCovered, percent, rupees, signedPercent, times } from "@/lib/format";
import { companyLink } from "@/lib/links";
import type { Listed } from "@/lib/types";

// The screener on the Companies page. Search or pick a sector to filter, click a
// heading to sort, choose which columns to see, and download what is shown.

type Figure = Exclude<keyof CompanyRow, "ticker" | "name" | "sector" | "kind">;

const COLUMNS: { key: Figure; label: string; show: (value: number) => string; first?: boolean }[] = [
  { key: "price", label: "Price", show: rupees, first: true },
  { key: "change", label: "Day change", show: signedPercent, first: true },
  { key: "market_cap_cr", label: "Market cap", show: crore, first: true },
  { key: "pe", label: "P/E", show: times, first: true },
  { key: "pb", label: "P/B", show: times },
  { key: "ev_ebitda", label: "EV/EBITDA", show: times },
  { key: "dividend_yield", label: "Dividend yield", show: percent },
  { key: "roe", label: "ROE", show: percent, first: true },
  { key: "roce", label: "ROCE", show: percent },
  { key: "margin", label: "Margin", show: percent, first: true },
  { key: "net_margin", label: "Net margin", show: percent },
  { key: "growth", label: "Growth", show: percent, first: true },
  { key: "profit_growth", label: "Profit growth", show: percent },
  { key: "debt_to_equity", label: "Debt/equity", show: (value) => `${value.toFixed(2)}x` },
  { key: "vs_fair_value", label: "Price vs peers", show: signedPercent, first: true },
];

type SortKey = "name" | Figure;

const PAGE = 60; // rows shown before "Show more", so the page stays quick

export function CompanyTable({ companies, missing, day }: { companies: CompanyRow[]; missing: Listed[]; day: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: "market_cap_cr", down: true });
  const [shown, setShown] = useState(PAGE);
  const [chosen, setChosen] = useState<Figure[]>(COLUMNS.filter((column) => column.first).map((column) => column.key));

  const columns = COLUMNS.filter((column) => chosen.includes(column.key));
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

  // Nothing found: is it a company that isn't covered yet?
  const unknown = matches.length === 0 && !sector ? suggest(query, missing, 1)[0] : undefined;
  const gap = unknown ? { name: unknown.name, instead: unknown.instead! } : matches.length === 0 && !sector ? readQuestion(query, missing).missing : undefined;

  // The first click on a figure shows the highest first. A second click flips it.
  function sortBy(key: SortKey) {
    setSort((old) => (old.key === key ? { key, down: !old.down } : { key, down: key !== "name" }));
  }

  // A spreadsheet file of what is shown now. Ratios are plain decimals: 0.185 is 18.5%.
  function download() {
    const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const lines = [
      ["Ticker", "Company", "Sector", ...columns.map((column) => column.label)],
      ...matches.map((row) => [row.ticker, quote(row.name), quote(row.sector), ...columns.map(({ key }) => row[key] ?? "")]),
    ];
    const file = new Blob(["\uFEFF" + lines.map((line) => line.join(",")).join("\n")], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `niftylens-companies-${day}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function heading(key: SortKey, label: string, style: string) {
    const active = sort.key === key;
    return (
      <th
        key={key}
        scope="col"
        aria-sort={active ? (sort.down ? "descending" : "ascending") : undefined}
        className={`border-b border-line-strong bg-background py-2.5 font-normal md:sticky md:top-0 ${style}`}
      >
        <button type="button" onClick={() => sortBy(key)} className={`whitespace-nowrap transition-colors hover:text-foreground ${active ? "text-foreground" : ""}`}>
          {active && <span aria-hidden="true" className="text-accent">{sort.down ? "↓ " : "↑ "}</span>}
          {label}
        </button>
      </th>
    );
  }

  const button =
    "inline-flex shrink-0 items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-sm transition-colors hover:border-faint hover:bg-surface";

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Search companies"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setShown(PAGE); }}
          placeholder="Search by name, ticker or sector"
          autoComplete="off"
          className="w-full min-w-0 rounded-full border border-line-strong bg-surface px-5 py-2 transition-colors placeholder:text-faint focus:border-accent focus:outline-none sm:w-auto sm:flex-1"
        />
        <DropdownMenu.Root>
          <DropdownMenu.Trigger className={button}>
            <Columns3 aria-hidden="true" strokeWidth={1.75} className="size-[18px] text-muted" />
            Columns
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={8} collisionPadding={12} className="z-40 max-h-[70dvh] w-56 overflow-y-auto rounded-xl border border-line-strong bg-surface p-1.5 shadow-2xl shadow-black">
              {COLUMNS.map(({ key, label }) => (
                <DropdownMenu.CheckboxItem
                  key={key}
                  checked={chosen.includes(key)}
                  onCheckedChange={(on) => setChosen(on ? [...chosen, key] : chosen.filter((other) => other !== key))}
                  onSelect={(event) => event.preventDefault() /* keep the list open */}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface-2 data-[state=unchecked]:text-muted"
                >
                  {label}
                  <DropdownMenu.ItemIndicator>
                    <Check aria-hidden="true" className="size-4 text-accent" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.CheckboxItem>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        <button type="button" onClick={download} className={button}>
          <Download aria-hidden="true" strokeWidth={1.75} className="size-[18px] text-muted" />
          Download CSV
        </button>
      </div>

      <div role="group" aria-label="Sector" className="mt-3 flex gap-2 overflow-x-auto pb-1 md:flex-wrap">
        {["", ...sectors].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={sector === name}
            onClick={() => { setSector(sector === name ? "" : name); setShown(PAGE); }}
            className="shrink-0 rounded-full border border-line px-3 py-1 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-foreground aria-pressed:border-foreground aria-pressed:text-foreground"
          >
            {name || "All"}
          </button>
        ))}
      </div>

      {/* The table scrolls inside its own box, so the headings and names stay in view. */}
      <div tabIndex={0} role="region" aria-label="Companies" className="mt-5 overflow-auto md:max-h-[calc(100dvh-12rem)]">
        <table className="w-full border-separate border-spacing-0 text-right text-sm tabular-nums">
          <thead className="text-xs text-muted">
            <tr>
              {heading("name", "Company", "sticky left-0 z-[2] pr-4 text-left")}
              {columns.map(({ key, label }) => heading(key, label, "z-[1] pl-5"))}
            </tr>
          </thead>
          <tbody>
            {matches.slice(0, shown).map((company) => (
              <tr key={company.ticker} onClick={() => router.push(companyLink(company.ticker))} className="group cursor-pointer">
                <th scope="row" className="sticky left-0 max-w-44 border-b border-line bg-background py-2 pr-4 text-left font-normal transition-colors group-hover:bg-surface sm:max-w-none">
                  {/* The whole row can be clicked. This link is for the keyboard, and to open a new tab. */}
                  <Link href={companyLink(company.ticker)} onClick={(event) => event.stopPropagation()} className="block truncate text-[15px]">
                    {company.name}
                  </Link>
                </th>
                {columns.map(({ key, show }) => {
                  const value = company[key];
                  return (
                    <td key={key} className={`whitespace-nowrap border-b border-line py-2 pl-5 font-mono text-[13px] transition-colors group-hover:bg-surface ${value == null ? "text-faint" : ""}`}>
                      {key === "change" ? <Change value={value} /> : value == null ? "n/a" : show(value)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {matches.length === 0 && (
          <p role="status" className="py-10 text-muted">
            {gap ? notCovered(gap.name, (gap.instead.length > 0 ? gap.instead : POPULAR).map((other) => other.name)) : "No company matches. Try a shorter word, or another sector."}
          </p>
        )}
        {matches.length > shown && (
          <button type="button" onClick={() => setShown(shown + PAGE)} className={`${button} sticky left-0 my-4`}>
            Show more
          </button>
        )}
      </div>
      <p className="mt-4 max-w-[80ch] text-xs leading-5 text-muted">
        Margin is EBITDA margin for most companies, net interest margin for banks and NBFCs, and net margin for insurers. Growth
        is of revenue or total income, or of net interest income for banks.
        Price vs peers compares the price with the middle of the peer fair value range. It isn&apos;t a price target. n/a means
        there is no fair figure, such as a P/E for a company making a loss.
      </p>
    </div>
  );
}
