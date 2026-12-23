"use client"; // rows open and close

import { ChevronRight } from "lucide-react";
import { Fragment, useState } from "react";
import type { FullYear } from "@/lib/data/companies";
import type { Kind } from "@/lib/kinds";

// Four years of accounts. Each main line opens to show the lines behind it.

type Group = { label: string; key: string; lines: [label: string, key: string][] };

const GROUPS: Record<Kind, Group[]> = {
  company: [
    { label: "Revenue", key: "revenue_cr", lines: [["EBITDA", "ebitda_cr"], ["Operating profit (EBIT)", "ebit_cr"], ["Net profit", "net_income_cr"]] },
    {
      label: "Total assets",
      key: "total_assets_cr",
      lines: [["Shareholders' equity", "total_equity_cr"], ["Total debt", "total_debt_cr"], ["Current liabilities", "current_liabilities_cr"], ["Cash and short-term investments", "cash_cr"]],
    },
    { label: "Free cash flow", key: "fcf_cr", lines: [["Cash from operations", "cfo_cr"], ["Capital spending", "capex_cr"]] },
  ],
  bank: [
    { label: "Net interest income", key: "nii_cr", lines: [["Interest income", "interest_income_cr"], ["Net profit", "net_income_cr"]] },
    { label: "Total assets", key: "total_assets_cr", lines: [["Loans", "loans_cr"], ["Shareholders' equity", "total_equity_cr"], ["Total debt", "total_debt_cr"]] },
  ],
  nbfc: [
    { label: "Total income", key: "revenue_cr", lines: [["Net interest income", "nii_cr"], ["Net profit", "net_income_cr"]] },
    { label: "Total assets", key: "total_assets_cr", lines: [["Loans", "loans_cr"], ["Shareholders' equity", "total_equity_cr"], ["Total debt", "total_debt_cr"]] },
  ],
  insurer: [
    { label: "Total income", key: "revenue_cr", lines: [["Claims and benefits", "claims_cr"], ["Net profit", "net_income_cr"]] },
    { label: "Total assets", key: "total_assets_cr", lines: [["Shareholders' equity", "total_equity_cr"], ["Total debt", "total_debt_cr"]] },
  ],
};

export function Statements({ years, kind }: { years: FullYear[]; kind: Kind }) {
  const groups = GROUPS[kind];
  const [open, setOpen] = useState<string[]>([groups[0].key]);
  const cells = (key: string, style: string) =>
    years.map(({ year, figures }) => (
      <td key={year} className={`whitespace-nowrap pl-5 font-mono text-[13px] ${style} ${figures[key] == null ? "text-faint" : ""}`}>
        {figures[key] == null ? "n/a" : Math.round(figures[key]).toLocaleString("en-IN")}
      </td>
    ));

  return (
    <div className="overflow-x-auto">
      <table className="w-full max-w-4xl text-right tabular-nums">
        <caption className="pb-3 text-left text-sm text-muted">All figures in ₹ crore. Click a line to see what is behind it.</caption>
        <thead className="text-xs text-muted">
          <tr className="border-b border-line-strong">
            <th scope="col"><span className="sr-only">Line</span></th>
            {years.map(({ year }) => <th key={year} scope="col" className="py-2 pl-5 font-mono font-normal">{year}</th>)}
          </tr>
        </thead>
        <tbody>
          {groups.map(({ label, key, lines }) => {
            const shown = open.includes(key);
            return (
              <Fragment key={key}>
                <tr className="border-b border-line">
                  <th scope="row" className="sticky left-0 bg-background text-left font-semibold">
                    <button
                      type="button"
                      aria-expanded={shown}
                      onClick={() => setOpen(shown ? open.filter((other) => other !== key) : [...open, key])}
                      className="flex w-full items-center gap-2 py-3 text-left transition-colors hover:text-accent"
                    >
                      <ChevronRight aria-hidden="true" className={`size-4 shrink-0 text-muted transition-transform ${shown ? "rotate-90" : ""}`} />
                      {label}
                    </button>
                  </th>
                  {cells(key, "font-semibold")}
                </tr>
                {shown &&
                  lines.map(([name, column]) => (
                    <tr key={column} className="border-b border-line text-muted">
                      <th scope="row" className="sticky left-0 bg-background py-2.5 pl-6 text-left text-sm font-normal">{name}</th>
                      {cells(column, "")}
                    </tr>
                  ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
