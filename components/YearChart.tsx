"use client"; // charts are drawn in the browser

import { Bar, BarChart, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { percent, rupees } from "@/lib/format";

// One small bar chart with a bar for each year. Every bar has its value written on it.

const FORMATS = {
  crore: { label: (value: number) => Math.round(value).toLocaleString("en-IN"), full: (value: number) => `${rupees(value)} crore` },
  percent: { label: percent, full: percent },
  times: { label: (value: number) => `${value.toFixed(2)}x`, full: (value: number) => `${value.toFixed(2)}x` },
};
export type ChartFormat = keyof typeof FORMATS;

export function YearChart({ title, format, data }: { title: string; format: ChartFormat; data: { year: string; value: number | null }[] }) {
  const { label, full } = FORMATS[format];
  const missing = data.filter((point) => point.value == null).map((point) => point.year);
  return (
    <figure className="min-w-0 break-inside-avoid">
      <figcaption className="text-sm">{title}</figcaption>
      <div className="mt-2 h-40">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 340, height: 160 }}>
          <BarChart data={data} margin={{ top: 18, right: 0, bottom: 0, left: 0 }}>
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
              dataKey="value"
              fill="var(--chart)"
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="value"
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
}
