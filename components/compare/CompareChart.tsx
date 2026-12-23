"use client"; // charts are drawn in the browser

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LINES } from "@/components/compare/lines";

// One ratio over the years, with a line for each company.
export function CompareChart({
  title,
  names,
  data,
  times = false,
}: {
  title: string;
  names: string[];
  data: { year: string; values: (number | null)[] }[]; // values are in the same order as names
  times?: boolean; // shown as 1.95x instead of 37.1%
}) {
  const show = (value: number, places: number) => (times ? `${value.toFixed(places + 1)}x` : `${(value * 100).toFixed(places)}%`);
  const tick = { fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-geist-mono)" };
  return (
    <figure className="min-w-0">
      <figcaption className="text-sm">{title}</figcaption>
      <div className="mt-3 h-52">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 360, height: 208 }}>
          <LineChart data={data} margin={{ top: 6, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="year" tickLine={false} axisLine={{ stroke: "var(--line)" }} tickMargin={8} padding={{ left: 14, right: 8 }} tick={tick} />
            <YAxis width={44} tickLine={false} axisLine={false} tickCount={4} tickFormatter={(value) => show(value, 0)} tick={tick} />
            <Tooltip
              cursor={{ stroke: "var(--line-strong)" }}
              isAnimationActive={false}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs">
                    <p className="text-muted">{label}</p>
                    <dl className="mt-1 grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5">
                      {names.map((name, index) => {
                        const value = (payload[0].payload as { values: (number | null)[] }).values[index];
                        return (
                          <div key={name} className="contents">
                            <dt>{name}</dt>
                            <dd className="text-right font-mono">{value == null ? "n/a" : show(value, 1)}</dd>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                ) : null
              }
            />
            {names.map((name, index) => (
              <Line
                key={name}
                name={name}
                dataKey={(row: { values: (number | null)[] }) => row.values[index]}
                type="linear"
                stroke={LINES[index].colour}
                strokeWidth={2}
                strokeDasharray={LINES[index].dash}
                dot={{ r: 3, strokeWidth: 0, fill: LINES[index].colour }}
                activeDot={{ r: 5, strokeWidth: 0 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
