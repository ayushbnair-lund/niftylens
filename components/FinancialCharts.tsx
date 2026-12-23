"use client"; // charts are drawn in the browser

import { Bar, BarChart, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartYear } from "@/lib/companies";

// Three small charts over the last 4 years: revenue, EBITDA margin and ROE. For
// banks and NBFCs: net interest income, net interest margin and ROE.
// Each has its own scale, so they are separate charts and not one crowded one.

const crore = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")} crore`;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

const charts = (lender: boolean) => [
  {
    key: "income",
    title: lender ? "Net interest income (₹ crore)" : "Revenue (₹ crore)",
    label: (value: number) => Math.round(value).toLocaleString("en-IN"),
    full: crore,
  },
  { key: "margin", title: lender ? "Net interest margin (on all assets)" : "EBITDA margin", label: percent, full: percent },
  { key: "roe", title: "Return on equity (ROE)", label: percent, full: percent },
] as const;

export function FinancialCharts({ years, lender }: { years: ChartYear[]; lender: boolean }) {
  return (
    <section id="financials" className="mt-12 break-inside-avoid">
      <h2 className="text-lg font-semibold tracking-tight">Last {years.length} years</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-3 print:grid-cols-3">
        {charts(lender).map(({ key, title, label, full }) => {
          const missing = years.filter((year) => year[key] == null).map((year) => year.year);
          return (
            <figure key={key} className="min-w-0 border border-line p-4">
              <figcaption className="text-sm">{title}</figcaption>
              <div className="mt-3 h-44">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 240, height: 176 }}>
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
                          <div className="border border-line bg-background px-3 py-2 text-xs">
                            <div className="font-mono font-semibold">{full(Number(payload[0].value))}</div>
                            <div className="text-muted">{year}</div>
                          </div>
                        ) : null
                      }
                    />
                    <Bar
                      dataKey={key}
                      fill="var(--accent)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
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
    </section>
  );
}
