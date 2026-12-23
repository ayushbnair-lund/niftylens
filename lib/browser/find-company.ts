// Works out which company a typed question is about, so "Is Titan expensive?"
// goes straight to Titan. This is plain word matching. No AI is involved.

export type Listed = { ticker: string; name: string; sector: string };

// What people call companies whose official name or ticker is different.
const NICKNAMES: Record<string, string[]> = {
  "ADANIPORTS.NS": ["adani ports"],
  "APOLLOHOSP.NS": ["apollo"],
  "BEL.NS": ["bharat electronics"],
  "BHARTIARTL.NS": ["airtel", "bharti"],
  "DRREDDY.NS": ["dr reddy", "dr reddys", "reddys"],
  "ETERNAL.NS": ["eternal", "zomato", "blinkit"],
  "HCLTECH.NS": ["hcl", "hcl tech"],
  "HINDUNILVR.NS": ["hul", "hindustan unilever"],
  "ICICIBANK.NS": ["icici"],
  "INDIGO.NS": ["indigo", "interglobe"],
  "KOTAKBANK.NS": ["kotak"],
  "LT.NS": ["l and t", "larsen"],
  "M&M.NS": ["m and m", "mahindra"],
  "MARUTI.NS": ["maruti"],
  "MAXHEALTH.NS": ["max healthcare"],
  "ONGC.NS": ["ongc"],
  "POWERGRID.NS": ["power grid"],
  "RELIANCE.NS": ["reliance", "ril"],
  "SBIN.NS": ["sbi", "state bank"],
  "SUNPHARMA.NS": ["sun pharma"],
  "TATACONSUM.NS": ["tata consumer"],
  "TMPV.NS": ["tata motors"],
  "ULTRACEMCO.NS": ["ultratech"],
};
const ENDINGS = / (company|industries|laboratories|technologies|corporation|products)$/;

// "L&T's margins?" becomes "l and t s margins", with spaces between the words.
const words = (text: string) =>
  text.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

function namesOf({ ticker, name }: Listed) {
  const full = words(name.replace(/\(.*\)/, ""));
  return [full, full.replace(ENDINGS, ""), words(ticker.replace(".NS", "")), ...(NICKNAMES[ticker] ?? [])];
}

// The company named in the text, if there is one. If two are named, the one named
// first wins. A longer name beats a shorter one: "Tech Mahindra" isn't "Mahindra".
export function findCompany<T extends Listed>(text: string, companies: T[]): T | undefined {
  const padded = ` ${words(text)} `;
  let best: { company: T; start: number; end: number } | undefined;
  for (const company of companies) {
    for (const name of namesOf(company)) {
      const start = padded.indexOf(` ${name} `);
      if (start < 0) continue;
      const end = start + name.length;
      const inside = best && start >= best.start && end <= best.end;
      const covers = best && start <= best.start && end >= best.end && name.length > best.end - best.start;
      if (!best || covers || (!inside && start < best.start && end <= best.start)) best = { company, start, end };
    }
  }
  return best?.company;
}

// Companies to suggest while someone types, best match first.
export function suggest<T extends Listed>(text: string, companies: T[], most: number): T[] {
  const typed = words(text);
  if (!typed) return [];
  const rank = (company: T) => {
    const names = namesOf(company);
    if (names.some((name) => name.startsWith(typed))) return 0;
    if (names.some((name) => ` ${name}`.includes(` ${typed}`))) return 1;
    return words(company.sector).includes(typed) && typed.length > 2 ? 2 : 3;
  };
  return companies
    .map((company) => ({ company, rank: rank(company) }))
    .filter((entry) => entry.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, most)
    .map((entry) => entry.company);
}
