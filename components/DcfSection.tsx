import type { Dcf } from "@/lib/dcf";

// The discounted cash flow, with every assumption shown and a grid of how the
// answer changes. All figures were worked out by the pipeline.

const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const percent = (value: number) => `${(value * 100).toFixed(1)}%`;

export function DcfSection({ dcf }: { dcf: Dcf }) {
  if (dcf.value_mid == null) {
    return (
      <section className="mt-12">
        <h2 className="font-mono text-sm text-accent">Discounted cash flow (DCF)</h2>
        <p className="mt-3 text-sm text-muted">{dcf.method_note}</p>
      </section>
    );
  }
  const assumptions = [
    ["Operating profit after tax", `${rupees(dcf.base_profit_cr)} crore`],
    ["Return on capital", percent(dcf.return_on_capital)],
    ["Growth, first 5 years", percent(dcf.first_growth)],
    ["Growth after year 10", percent(dcf.terminal_growth)],
    ["Discount rate", percent(dcf.discount_rate)],
    ["Beta", dcf.beta.toFixed(2)],
  ];
  return (
    <section className="mt-12 break-inside-avoid">
      <h2 className="font-mono text-sm text-accent">Discounted cash flow (DCF)</h2>
      <p className="mt-3">
        {rupees(dcf.value_low)} to {rupees(dcf.value_high)} per share, against a price of {rupees(dcf.price)}.{" "}
        <span className="text-muted">
          {dcf.growth_in_price == null
            ? "No growth rate from -20% to 60% a year for 5 years gives today's price."
            : `Today's price needs profit to ${dcf.growth_in_price < 0 ? "shrink" : "grow"} by ${percent(Math.abs(dcf.growth_in_price))} a year for 5 years.`}
        </span>
      </p>
      <div className="mt-4 grid gap-8 text-sm sm:grid-cols-2 print:grid-cols-2">
        <dl className="border-t border-line">
          {assumptions.map(([name, value]) => (
            <div key={name} className="flex justify-between gap-4 border-b border-line py-2">
              <dt className="text-muted">{name}</dt>
              <dd className="tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="overflow-x-auto">
          <table className="w-full text-right tabular-nums">
            <caption className="pb-2 text-left text-xs text-muted">
              Value per share: discount rate (down) and growth after year 10 (across)
            </caption>
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th scope="col">
                  <span className="sr-only">Discount rate</span>
                </th>
                {dcf.grid[0].values.map((cell) => (
                  <th key={cell.terminal_growth} scope="col" className="py-2 pl-4 font-normal">
                    {percent(cell.terminal_growth)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dcf.grid.map((row, r) => (
                <tr key={row.discount_rate} className="border-b border-line">
                  <th scope="row" className="py-2 text-left text-xs font-normal text-muted">
                    {percent(row.discount_rate)}
                  </th>
                  {row.values.map((cell, c) => (
                    <td
                      key={cell.terminal_growth}
                      className={`py-2 pl-4 ${r === 1 && c === 1 ? "font-semibold text-accent" : ""}`}
                    >
                      {rupees(cell.value)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        {dcf.method_note} Small changes in these assumptions change the answer a lot. As of {dcf.day}.
      </p>
    </section>
  );
}
