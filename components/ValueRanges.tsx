import type { Overview } from "@/lib/companies";
import type { Dcf } from "@/lib/dcf";
import { percent, rupees } from "@/lib/format";

// Compares today's price with each valuation, on one scale. Bankers call this a
// football field chart. All the values were worked out by the pipeline.

export function ValueRanges({ overview, dcf }: { overview: Overview; dcf?: Dcf }) {
  const { price } = overview;
  const ranges = [
    { name: "52-week range", hint: "What people have paid", low: overview.low_52w, mid: null, high: overview.high_52w, note: null },
    {
      name: "Peer multiples",
      hint: "If it were priced like similar companies",
      low: overview.fair_value_low,
      mid: overview.fair_value_mid,
      high: overview.fair_value_high,
      note: overview.method_note,
    },
    // Banks and NBFCs have no DCF at all, so they get no row for it.
    ...(dcf
      ? [
          {
            name: "Discounted cash flow",
            hint: "What its future cash is worth, on cautious assumptions",
            low: dcf.value_low,
            mid: dcf.value_mid,
            high: dcf.value_high,
            note: dcf.method_note,
          },
        ]
      : []),
  ];
  const usable = ranges.filter((range) => range.low != null && range.high != null);
  const scale = Math.max(price, ...usable.map((range) => range.high as number)) * 1.04;
  const position = (value: number) => `${(Math.max(value, 0) / scale) * 100}%`;

  return (
    <section id="valuation" className="mt-12 break-inside-avoid">
      <h2 className="text-lg font-semibold tracking-tight">What is it worth?</h2>
      <p className="mt-2 text-sm text-muted">
        The vertical line is today&apos;s price, {rupees(price)}. A mark on a bar is the middle value.
      </p>
      <dl className="mt-5 space-y-5">
        {ranges.map(({ name, hint, low, mid, high, note }) => (
          <div key={name} className="grid gap-x-6 gap-y-2 sm:grid-cols-[13rem_1fr]">
            <dt className="text-sm">
              {name}
              <span className="block text-xs text-muted">{hint}</span>
            </dt>
            {low == null || high == null ? (
              <dd className="text-sm text-muted">{note ?? "Not available."}</dd>
            ) : (
              <dd className="text-sm">
                <div className="relative h-7 bg-surface" aria-hidden="true">
                  <div
                    className="absolute inset-y-1.5 min-w-1 rounded-sm bg-accent"
                    style={{ left: position(low), width: `calc(${position(high)} - ${position(low)})` }}
                  />
                  {mid != null && (
                    <div className="absolute inset-y-1.5 w-0.5 bg-background" style={{ left: position(mid) }} />
                  )}
                  <div className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: position(price) }} />
                </div>
                <p className="mt-1.5 font-mono text-[13px]">
                  {rupees(low)} to {rupees(high)}
                  {mid != null && (
                    <span className="text-muted">
                      {" "}
                      · middle {rupees(mid)}, so the price is {percent(Math.abs(price / mid - 1))}{" "}
                      {price >= mid ? "above" : "below"} it
                    </span>
                  )}
                </p>
              </dd>
            )}
          </div>
        ))}
      </dl>
      {overview.fair_value_mid != null && overview.method_note && (
        <p className="mt-4 text-xs text-muted">Peer multiples: {overview.method_note}</p>
      )}
    </section>
  );
}
