import { cacheLife } from "next/cache";
import { getCompanies, getDataStatus, getFullYears, getHills, getOverview } from "@/lib/data/companies";
import { getDb } from "@/lib/data/db";
import { getDcf } from "@/lib/data/dcf";
import { searchDocuments } from "@/lib/agent/documents";
import { EXAMPLES } from "@/lib/data/examples";
import { getExample } from "@/lib/agent/runs";

// Everything the front page shows, all of it from the database. The page is ready
// before anyone visits, so it opens at once. "use cache" keeps a copy and reads the
// database again about once an hour.

const POINTS = 96; // along each mountain ridge
const SEARCH = { ticker: "BEL.NS", query: "order book position of the Company" };

export async function getLanding() {
  "use cache";
  cacheLife("hours");

  const [featured] = EXAMPLES;
  const [status, documents, companies, run, years, overview, dcf, ridges, hills, pages] = await Promise.all([
    getDataStatus(),
    countDocuments(),
    getCompanies(),
    getExample(featured.ticker, featured.question),
    getFullYears(featured.ticker),
    getOverview(featured.ticker),
    getDcf(featured.ticker),
    getRidges(),
    getHills(),
    searchDocuments(SEARCH.ticker, SEARCH.query),
  ]);
  return {
    featured,
    status,
    documents,
    tape: companies.map(({ ticker, name, price, change }) => ({ ticker, name, price, change })),
    run,
    latest: years.at(-1),
    overview,
    dcf,
    ridges,
    hills,
    search: pages[0] && { ...SEARCH, ...pages[0] },
  };
}

async function countDocuments() {
  const [row] = await getDb()`
    select count(*) filter (where kind = 'concall')::int as calls,
           count(*) filter (where kind = 'annual_report')::int as reports
    from documents`;
  return row as { calls: number; reports: number };
}

// The mountains behind the headline: one ridge per company, the largest first. Each
// is five years of its share price, cut into 96 equal stretches. The lowest point of
// each becomes 0 and the highest 255.
async function getRidges() {
  const rows = await getDb()`
    select array_agg(average order by stretch) as prices
    from (
      select ticker, stretch, avg(close) as average
      from (
        select ticker, close, ntile(${POINTS}::int) over (partition by ticker order by date) as stretch
        from price_history
      ) days
      group by ticker, stretch
    ) stretches
    join lateral (
      select market_cap_cr from snapshots s where s.ticker = stretches.ticker order by as_of desc limit 1
    ) size on true
    group by ticker, market_cap_cr
    having count(*) = ${POINTS}
    order by market_cap_cr desc nulls last`;
  return rows.map(({ prices }) => {
    const low = Math.min(...prices);
    const span = Math.max(...prices) - low || 1;
    return (prices as number[]).map((price) => Math.round(((price - low) / span) * 255));
  });
}
