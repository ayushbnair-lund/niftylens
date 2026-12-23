"use client"; // drawn in the browser, and reacts to the period buttons

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PricePoint } from "@/lib/companies";
import { niceDate, rupees, signedPercent } from "@/lib/format";

// Daily closing prices, for up to 5 years.

const PERIODS = [
  { label: "6M", months: 6 },
  { label: "1Y", months: 12 },
  { label: "3Y", months: 36 },
  { label: "5Y", months: 60 },
];

const monthAndYear = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

export function PriceChart({ prices }: { prices: PricePoint[] }) {
  const [months, setMonths] = useState(12);
  if (prices.length < 2) return null;

  const last = prices[prices.length - 1];
  const start = new Date(`${last.day}T00:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() - months);
  const from = start.toISOString().slice(0, 10);
  const shown = prices.filter((point) => point.day >= from);
  const change = last.close / shown[0].close - 1;

  return (
    <section id="price" className="mt-12 break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="text-lg font-semibold tracking-tight">Share price</h2>
        <div className="flex gap-1 print:hidden" role="group" aria-label="Period">
          {PERIODS.map((period) => (
            <button
              key={period.label}
              type="button"
              aria-pressed={months === period.months}
              onClick={() => setMonths(period.months)}
              className="px-2.5 py-1 font-mono text-xs text-muted transition-colors hover:text-foreground aria-pressed:bg-line aria-pressed:text-foreground"
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-sm">
        <span className="font-mono">{signedPercent(change)}</span>{" "}
        <span className="text-muted">
          since {niceDate(shown[0].day)}, from {rupees(shown[0].close)} to {rupees(last.close)}
        </span>
      </p>
      <div className="mt-3 h-72">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 848, height: 288 }}>
          <LineChart data={shown} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="day"
              tickFormatter={monthAndYear}
              minTickGap={70}
              tickMargin={10}
              tickLine={false}
              axisLine={{ stroke: "var(--line)" }}
              tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-geist-mono)" }}
            />
            <YAxis
              orientation="right"
              domain={["auto", "auto"]}
              width={56}
              tickFormatter={rupees}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-geist-mono)" }}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted)", strokeWidth: 1 }}
              isAnimationActive={false}
              content={({ active, payload, label }) =>
                active && payload?.[0]?.value != null ? (
                  <div className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs">
                    <div className="font-semibold tabular-nums">{rupees(Number(payload[0].value))}</div>
                    <div className="text-muted">{niceDate(String(label))}</div>
                  </div>
                ) : null
              }
            />
            <Line
              dataKey="close"
              type="linear"
              stroke="var(--chart)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: "var(--chart)", stroke: "var(--background)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-xs text-muted">
        Daily closing prices from Yahoo Finance, adjusted for splits and bonus issues but not for dividends or
        demergers.
      </p>
    </section>
  );
}
