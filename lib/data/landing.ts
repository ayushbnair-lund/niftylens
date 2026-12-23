import { cacheLife } from "next/cache";
import { getCompanies, getFullYears, getHills, getOverview, getPriceDate } from "@/lib/data/companies";
import { getDb } from "@/lib/data/db";
import { getDcf } from "@/lib/data/dcf";
import { searchDocuments } from "@/lib/agent/documents";
import { EXAMPLES } from "@/lib/data/examples";
import { getExample } from "@/lib/agent/runs";

// Everything the front page shows, all of it from the database. The page is ready
// before anyone visits, so it opens at once. "use cache" keeps a copy and reads the
// database again about once an hour.

const SHOWN = 45; // companies in the moving prices and the mountains. More would only be heavier
const POINTS = 96; // along each mountain ridge
const SEARCH = { ticker: "BEL.NS", query: "order book position of the Company" };

export async function getLanding() {
  "use cache";
  cacheLife("hours");

  const [featured] = EXAMPLES;
  const [date, companies, run, years, overview, dcf, ridges, hills, pages] = await Promise.all([
    getPriceDate(),
    getCompanies(),
    getExample(featured.ticker, featured.question),
    getFullYears(featured.ticker),
    getOverview(featured.ticker),
    getDcf(featured.ticker),
    getRidges(),
    getHills(),
    searchDocuments(SEARCH.ticker, SEARCH.query),
  ]);
  const largest = companies.sort((a, b) => (b.market_cap_cr ?? 0) - (a.market_cap_cr ?? 0)).slice(0, SHOWN);
  return {
    featured,
    date,
    tape: largest.map(({ ticker, name, price, change }) => ({ ticker, name, price, change })),
    run,
    latest: years.at(-1),
    overview,
    dcf,
    ridges,
    hills,
    search: pages[0] && { ...SEARCH, ...pages[0] },
  };
}

// The mountains behind the headline: one ridge per company, the largest first. Each
// is two years of its share price, cut into 96 equal stretches. The lowest point of
// each becomes 0 and the highest 255.
async function getRidges() {
  const rows = await getDb()`
    with largest as (
      select ticker, market_cap_cr from companies
      join lateral (select market_cap_cr from snapshots s where s.ticker = companies.ticker order by as_of desc limit 1) size on true
      where covered order by market_cap_cr desc nulls last limit ${SHOWN}
    )
    select array_agg(average order by stretch) as prices
    from (
      select ticker, stretch, avg(close) as average
      from (
        select ticker, close, ntile(${POINTS}::int) over (partition by ticker order by date) as stretch
        from price_history join largest using (ticker)
      ) days
      group by ticker, stretch
    ) stretches join largest using (ticker)
    group by ticker, market_cap_cr
    having count(*) = ${POINTS}
    order by market_cap_cr desc nulls last`;
  return rows.map(({ prices }) => {
    const low = Math.min(...prices);
    const span = Math.max(...prices) - low || 1;
    return (prices as number[]).map((price) => Math.round(((price - low) / span) * 255));
  });
}
