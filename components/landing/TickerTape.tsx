import Link from "next/link";
import { Change } from "@/components/shared/Change";
import { rupees } from "@/lib/format";
import { companyLink } from "@/lib/links";

type Quote = { ticker: string; name: string; price: number | null; change: number | null };

// A strip of every company's latest price, moving past like the ones at an exchange.
// The list is there twice, so it can loop without a gap.
export function TickerTape({ quotes, day }: { quotes: Quote[]; day: string }) {
  return (
    <section aria-label={`Share prices on ${day}`} className="overflow-x-auto border-y border-line bg-background motion-safe:overflow-x-clip">
      <div className="tape flex w-max">
        {[false, true].map((copy) => (
          <ul key={String(copy)} aria-hidden={copy} className={`flex shrink-0 ${copy ? "motion-reduce:hidden" : ""}`}>
            {quotes.map(({ ticker, name, price, change }) => (
              <li key={ticker}>
                <Link
                  href={companyLink(ticker)}
                  prefetch={false}
                  tabIndex={copy ? -1 : undefined}
                  title={name}
                  className="flex items-baseline gap-2.5 px-5 py-3 font-mono text-[13px] transition-colors hover:bg-surface focus-visible:-outline-offset-2"
                >
                  <span className="text-foreground">{ticker.replace(".NS", "")}</span>
                  <span className="text-muted">{price == null ? "n/a" : rupees(price)}</span>
                  <Change value={change} />
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}
