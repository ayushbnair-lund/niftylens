import { YearChart, type ChartFormat } from "@/components/charts/YearChart";
import type { ChartYear } from "@/lib/data/companies";

// Four charts over the last 4 years: revenue, EBITDA margin, ROE and free cash flow.
// For banks and NBFCs: net interest income, net interest margin, ROE and loans.
// Each has its own scale, so they are separate charts and not one crowded one.

const charts = (lender: boolean): { key: "income" | "margin" | "roe" | "last"; title: string; format: ChartFormat }[] => [
  { key: "income", title: lender ? "Net interest income (₹ crore)" : "Revenue (₹ crore)", format: "crore" },
  { key: "margin", title: lender ? "Net interest margin, on all assets" : "EBITDA margin", format: "percent" },
  { key: "roe", title: "Return on equity (ROE)", format: "percent" },
  { key: "last", title: lender ? "Loans (₹ crore)" : "Free cash flow (₹ crore)", format: "crore" },
];

export function FinancialCharts({ years, lender }: { years: ChartYear[]; lender: boolean }) {
  return (
    <div className="grid gap-x-8 gap-y-7 max-xl:sm:grid-cols-2 print:grid-cols-2">
      {charts(lender).map(({ key, title, format }) => (
        <YearChart key={key} title={title} format={format} data={years.map((year) => ({ year: year.year, value: year[key] }))} />
      ))}
    </div>
  );
}
