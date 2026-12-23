import type { Overview } from "@/lib/data/companies";
import type { Dcf } from "@/lib/data/dcf";
import { niceDate, percent, rupees } from "@/lib/format";

// Compares today's price with the range each method gives, on one scale. Bankers call
// this a football field chart. Every value was worked out by the pipeline.

export function FootballField({ overview, dcf, brief = false }: { overview: Overview; dcf?: Dcf; brief?: boolean }) {
  const { price, by_method, fair_value_mid } = overview;
  const methods = by_method ?? [];
  const rows = [
    { name: "52-week range", hint: "What people have paid", low: overview.low_52w, mid: null, high: overview.high_52w },
    ...methods.map((method) => ({ ...method, hint: "Priced like similar companies" })),
    // Older data has only the average of the peer methods.
    ...(methods.length === 0
      ? [{ name: "Peer multiples", hint: "Priced like similar companies", low: overview.fair_value_low, mid: fair_value_mid, high: overview.fair_value_high }]
      : []),
    // Banks, NBFCs and insurers have no DCF at all, so they get no row for it.
    ...(dcf ? [{ name: "Discounted cash flow", hint: "What its future cash is worth", low: dcf.value_low, mid: dcf.value_mid, high: dcf.value_high }] : []),
  ];
  const highest = Math.max(price, ...rows.map((row) => row.high ?? 0)) * 1.06;
  const position = (value: number) => `${(Math.max(value, 0) / highest) * 100}%`;
  const near = price / highest > 0.7; // the price label would run off the right edge

  return (
    <figure className="break-inside-avoid">
      <figcaption className={brief ? "sr-only" : "text-pretty text-sm text-muted"}>
        Each bar is the range one method gives per share. The gap in a bar is its middle value.
      </figcaption>
      <div className={`relative isolate pt-7 ${brief ? "" : "mt-5"}`}>
        {/* Today's price: one line through every bar. */}
        <div aria-hidden="true" className="absolute inset-y-0 z-10 w-px bg-foreground" style={{ left: position(price) }}>
          <span className={`absolute top-0 whitespace-nowrap font-mono text-xs ${near ? "right-2" : "left-2"}`}>
            Price {rupees(price)}
          </span>
        </div>
        <dl className="space-y-5">
          {rows.map(({ name, hint, low, mid, high }) => (
            <div key={name}>
              {/* The dark background keeps the price line from crossing the words. */}
              <dt className="relative z-20 w-fit bg-background pr-2 text-sm">
                {name} {!brief && <span className="text-xs text-faint">{hint}</span>}
              </dt>
              <dd>
                {low == null || high == null ? (
                  <p className="mt-1 text-sm text-muted">Not available</p>
                ) : (
                  <>
                    <div aria-hidden="true" className="relative mt-1.5 h-4 rounded bg-surface">
                      <div className="absolute inset-y-0 min-w-1 rounded bg-chart" style={{ left: position(low), width: `calc(${position(high)} - ${position(low)})` }} />
                      {mid != null && <div className="absolute inset-y-0 w-0.5 bg-background" style={{ left: position(mid) }} />}
                    </div>
                    <p className="relative z-20 mt-1.5 w-fit bg-background pr-2 font-mono text-xs text-muted">
                      {rupees(low)} to {rupees(high)}
                      {mid != null && `, middle ${rupees(mid)}`}
                    </p>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={brief ? "hidden" : "mt-6 space-y-2 text-xs leading-5 text-muted"}>
        {fair_value_mid != null && (
          <p>
            Averaging the peer methods gives {rupees(fair_value_mid)}, so the price is {percent(Math.abs(price / fair_value_mid - 1))}{" "}
            {price >= fair_value_mid ? "above" : "below"} the middle.
          </p>
        )}
        {overview.method_note && <p>Peers: {overview.method_note}</p>}
        {dcf && <p>DCF: {dcf.method_note}</p>}
        <p>These are ranges, not price targets. As of {niceDate(overview.day)}.</p>
      </div>
    </figure>
  );
}
