import { YearChart, type ChartFormat } from "@/components/charts/YearChart";
import type { ChartYear } from "@/lib/data/companies";
import { HEADLINES, type Kind } from "@/lib/kinds";

// Four charts over the last 4 years. For a company: revenue, EBITDA margin, ROE and free
// cash flow. For a bank, NBFC or insurer: the figures it is judged on (lib/kinds.ts).
// Each has its own scale, so they are separate charts and not one crowded one.

const charts = (kind: Kind): { key: "income" | "margin" | "roe" | "last"; title: string; format: ChartFormat }[] => [
  { key: "income", title: `${HEADLINES[kind].income} (₹ crore)`, format: "crore" },
  { key: "margin", title: HEADLINES[kind].margin, format: "percent" },
  { key: "roe", title: "Return on equity (ROE)", format: "percent" },
  { key: "last", title: `${HEADLINES[kind].last} (₹ crore)`, format: "crore" },
];

export function FinancialCharts({ years, kind }: { years: ChartYear[]; kind: Kind }) {
  return (
    <div className="grid gap-x-8 gap-y-7 max-xl:sm:grid-cols-2 print:grid-cols-2">
      {charts(kind).map(({ key, title, format }) => (
        <YearChart key={key} title={title} format={format} data={years.map((year) => ({ year: year.year, value: year[key] }))} />
      ))}
    </div>
  );
}
