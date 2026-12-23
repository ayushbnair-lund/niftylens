"use client"; // charts are drawn in the browser

import { Bar, BarChart, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartYear } from "@/lib/companies";

// Small charts over the last 4 years: revenue, EBITDA margin, ROE and free cash flow.
// For banks and NBFCs: net interest income, net interest margin, ROE and loans.
// Each has its own scale, so they are separate charts and not one crowded one.

const crore = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")} crore`;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const digits = (value: number) => Math.round(value).toLocaleString("en-IN");

const charts = (lender: boolean) => [
  { key: "income", title: lender ? "Net interest income (₹ crore)" : "Revenue (₹ crore)", label: digits, full: crore },
  { key: "margin", title: lender ? "Net interest margin, on all assets" : "EBITDA margin", label: percent, full: percent },
  { key: "roe", title: "Return on equity (ROE)", label: percent, full: percent },
  { key: "last", title: lender ? "Loans (₹ crore)" : "Free cash flow (₹ crore)", label: digits, full: crore },
] as const;

// "columns" is how many charts sit side by side where there is room.
export function FinancialCharts({ years, lender, columns = 1 }: { years: ChartYear[]; lender: boolean; columns?: 1 | 2 }) {
  return (
      <div className={`grid gap-x-8 gap-y-7 print:grid-cols-2 ${columns === 2 ? "sm:grid-cols-2" : "max-xl:sm:grid-cols-2"}`}>
        {charts(lender).map(({ key, title, label, full }) => {
          const missing = years.filter((year) => year[key] == null).map((year) => year.year);
          return (
            <figure key={key} className="min-w-0 break-inside-avoid">
              <figcaption className="text-sm">{title}</figcaption>
              <div className="mt-2 h-40">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height: 160 }}>
                  <BarChart data={years} margin={{ top: 18, right: 0, bottom: 0, left: 0 }}>
                    <XAxis
                      dataKey="year"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-geist-mono)" }}
                    />
                    {/* Hidden: every bar has its value written on it. Leaves room
                        below zero for labels when a value is negative. */}
                    <YAxis
                      hide
                      domain={([min, max]) => [min < 0 ? min - (max - min) * 0.18 : 0, Math.max(max, 0)]}
                    />
                    <ReferenceLine y={0} stroke="var(--line)" />
                    <Tooltip
                      cursor={{ fill: "var(--line)", opacity: 0.5 }}
                      isAnimationActive={false}
                      content={({ active, payload, label: year }) =>
                        active && payload?.[0]?.value != null ? (
                          <div className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs">
                            <div className="font-mono font-semibold">{full(Number(payload[0].value))}</div>
                            <div className="text-muted">{year}</div>
                          </div>
                        ) : null
                      }
                    />
                    <Bar
                      dataKey={key}
                      fill="var(--chart)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={false}
                    >
                      <LabelList
                        dataKey={key}
                        position="top"
                        fill="var(--foreground)"
                        fontSize={11}
                        fontFamily="var(--font-geist-mono)"
                        formatter={(value) => (value == null ? "" : label(Number(value)))}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {missing.length > 0 && (
                <p className="mt-2 text-xs text-muted">{missing.join(", ")}: not available</p>
              )}
            </figure>
          );
        })}
      </div>
  );
}
