import type { Listed } from "@/lib/types";

// Works out which company a typed question is about, so "Is Titan expensive?"
// goes straight to Titan. This is plain word matching. No AI is involved.

// What people call companies whose official name or ticker is different.
const NICKNAMES: Record<string, string[]> = {
  "ADANIPORTS.NS": ["adani ports"],
  "APOLLOHOSP.NS": ["apollo", "apollo hospitals"],
  "BANKBARODA.NS": ["bob"],
  "BEL.NS": ["bharat electronics"],
  "BHARTIARTL.NS": ["airtel", "bharti"],
  "CANBK.NS": ["canara"],
  "COLPAL.NS": ["colgate"],
  "DRREDDY.NS": ["dr reddy", "dr reddys", "reddys"],
  "ETERNAL.NS": ["zomato", "blinkit"],
  "GLAXO.NS": ["gsk"],
  "GODREJCP.NS": ["godrej consumer"],
  "HCLTECH.NS": ["hcl", "hcl tech"],
  "HDFCAMC.NS": ["hdfc amc"],
  "HDFCBANK.NS": ["hdfc"],
  "HDFCLIFE.NS": ["hdfc life"],
  "HINDPETRO.NS": ["hpcl"],
  "HINDUNILVR.NS": ["hul", "hindustan unilever"],
  "HYUNDAI.NS": ["hyundai"],
  "ICICIBANK.NS": ["icici"],
  "ICICIGI.NS": ["icici lombard"],
  "IDEA.NS": ["vodafone", "vi"],
  "INDHOTEL.NS": ["taj hotels"],
  "INDIGO.NS": ["indigo", "interglobe"],
  "JUBLFOOD.NS": ["dominos", "domino s"],
  "KOTAKBANK.NS": ["kotak"],
  "LGEINDIA.NS": ["lg", "lg electronics"],
  "LODHA.NS": ["macrotech"],
  "LT.NS": ["l and t", "larsen"],
  "LTM.NS": ["ltim", "ltimindtree"],
  "M&M.NS": ["m and m", "mahindra"],
  "MARUTI.NS": ["maruti"],
  "MAXHEALTH.NS": ["max healthcare"],
  "MOTHERSON.NS": ["samvardhana motherson"],
  "NAM-INDIA.NS": ["nippon", "nippon india"],
  "ONGC.NS": ["ongc"],
  "PIDILITIND.NS": ["fevicol"],
  "PIRAMALFIN.NS": ["piramal"],
  "POWERGRID.NS": ["power grid"],
  "RECLTD.NS": ["rec limited"],
  "RELIANCE.NS": ["reliance", "ril"],
  "SBIN.NS": ["sbi", "state bank"],
  "STARHEALTH.NS": ["star health"],
  "SUNPHARMA.NS": ["sun pharma"],
  "TATACONSUM.NS": ["tata consumer"],
  "TMPV.NS": ["tata motors"],
  "TORNTPHARM.NS": ["torrent pharma"],
  "TTML.NS": ["tata teleservices"],
  "ULTRACEMCO.NS": ["ultratech"],
  "VBL.NS": ["varun beverages"],
};
const ENDINGS = / (company|industries|laboratories|technologies|corporation|products|india|systems|international)$/;

// Names that are also everyday words. "What's the idea behind this?" isn't about
// Vodafone Idea, so these only count when written like a name.
const EVERYDAY = new Set(
  ("ace amber anthem astral brigade choice clean coal craftsman cub cupid embassy endurance engineers eternal fact " +
    "gland granules graphite idea intellect mankind oil page persistent pi prestige rainbow rec rites sail sci " +
    "signature supreme trident urban vi").split(" "),
);

// "L&T's margins?" becomes "l and t s margins", with spaces between the words.
const words = (text: string) =>
  text.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

const firstWord = (company: Listed) => words(company.name).split(" ")[0];

// How many companies start with each word. Only one is called Titan, but four are called
// Godrej something, so "Godrej" alone names none of them. Worked out once per list.
const starts = new WeakMap<Listed[], Map<string, number>>();
function countStarts(companies: Listed[]) {
  let counts = starts.get(companies);
  if (!counts) {
    counts = new Map();
    for (const company of companies) counts.set(firstWord(company), (counts.get(firstWord(company)) ?? 0) + 1);
    starts.set(companies, counts);
  }
  return counts;
}

function namesOf(company: Listed, companies: Listed[]) {
  const { ticker, name } = company;
  const full = words(name.replace(/\(.*\)/, ""));
  const short = full.replace(ENDINGS, "");
  const shared = !short.includes(" ") && (countStarts(companies).get(short) ?? 0) > 1;
  const inBrackets = words(name.match(/\((?:formerly )?(.*)\)/)?.[1] ?? ""); // "PB Fintech (Policybazaar)"
  return [
    full,
    ...(shared ? [] : [short]),
    words(ticker.replace(".NS", "")),
    ...(inBrackets === "india" ? [] : [inBrackets]),
    ...(NICKNAMES[ticker] ?? []),
  ].filter(Boolean);
}

// Is this everyday word written like a name here? "OIL" is, and so is "Oil" in the middle
// of a sentence, or anything typed on its own.
function writtenAsName(word: string, text: string) {
  if (words(text) === word) return true;
  const spelt = text.match(new RegExp(`(?<![A-Za-z0-9])${word}(?![A-Za-z0-9])`, "i"));
  if (!spelt) return false;
  if (spelt[0] === word.toUpperCase()) return true;
  return spelt.index! > 0 && /^[A-Z]/.test(spelt[0]);
}

// The company named in the text, if there is one. If two are named, the one named
// first wins. A longer name beats a shorter one: "Tech Mahindra" isn't "Mahindra".
export function findCompany<T extends Listed>(text: string, companies: T[]): T | undefined {
  const padded = ` ${words(text)} `;
  let best: { company: T; start: number; end: number } | undefined;
  for (const company of companies) {
    for (const name of namesOf(company, companies)) {
      const start = padded.indexOf(` ${name} `);
      if (start < 0 || (EVERYDAY.has(name) && !writtenAsName(name, text))) continue;
      const end = start + name.length;
      const inside = best && start >= best.start && end <= best.end;
      const covers = best && start <= best.start && end >= best.end && name.length > best.end - best.start;
      if (!best || covers || (!inside && start < best.start && end <= best.start)) best = { company, start, end };
    }
  }
  return best?.company;
}

// Companies to suggest while someone types, best match first. Ones that aren't covered yet
// come after the rest.
export function suggest<T extends Listed>(text: string, companies: T[], most: number): T[] {
  const typed = words(text);
  if (!typed) return [];
  const rank = (company: T) => {
    const names = namesOf(company, companies);
    if (names.some((name) => name.startsWith(typed))) return 0;
    if (names.some((name) => ` ${name}`.includes(` ${typed}`))) return 1;
    return !company.instead && words(company.sector).includes(typed) && typed.length > 2 ? 2 : 3;
  };
  return companies
    .map((company) => ({ company, rank: rank(company), gap: company.instead ? 1 : 0 }))
    .filter((entry) => entry.rank < 3)
    .sort((a, b) => a.gap - b.gap || a.rank - b.rank)
    .slice(0, most)
    .map((entry) => entry.company);
}

// Words that start with a capital in a question without being a company.
const NOT_NAMES = new Set(
  ("a about after also an analyse analyze and any april are august before better break briefly bse buy " +
    "can capex cash ceo cfo check compare compared could dcf debt december describe did discuss do does e " +
    "ebitda ev explain fair february find friday fy give good growth has have how i if ignore in india " +
    "indian indias ipo is it its january july june just last latest let list look make management many " +
    "march margin margins may mention monday more most my new next nim no not november now nse october of " +
    "on only or outline p pat pe peers pick please predict profit q1 q2 q3 q4 rank research returns " +
    "revenue risks roa roce roe rs sales say search see sell september share shares should show stock " +
    "stocks summarise summarize talk tell than that the their then these think this thursday today " +
    "tuesday use using valuation versus vs want was wednesday were what whats when where which who why " +
    "will with would write year yes you your yoy").split(" "),
);

// A guess at the company in a question about one we have never heard of: the first words
// written like a name. "Is Zerodha profitable?" gives "Zerodha".
export function guessName(text: string): string | undefined {
  const runs = text.match(/[A-Z][\w&.-]*(?: (?:& )?[A-Z][\w&.-]*)*/g) ?? [];
  for (const run of runs) {
    const kept = run.replace(/[.-]+$/, "").split(" ");
    while (kept.length && (NOT_NAMES.has(words(kept[0])) || /^FY\d*$/.test(kept[0]))) kept.shift();
    while (kept.length && NOT_NAMES.has(words(kept[kept.length - 1]))) kept.pop();
    const name = kept.join(" ");
    if (name.length > 2) return name;
  }
}

type Missing = { name: string; instead: { ticker: string; name: string }[] };

// What a typed question is about: a company people can research, one that isn't covered
// yet, or neither, when it's not clear which company is meant.
export function readQuestion<T extends Listed>(text: string, companies: T[]): { company?: T; missing?: Missing } {
  const company = findCompany(text, companies);
  if (company) return company.instead ? { missing: { name: company.name, instead: company.instead } } : { company };
  // A few words without a question mark are probably just a name, even in small letters.
  const short = text.trim().split(/\s+/);
  const bare = short.length <= 3 && !text.includes("?") && !short.some((word) => NOT_NAMES.has(words(word))) ? text.trim() : undefined;
  const name = guessName(text) ?? bare;
  // "Which Tata company is cheapest?" names several we do cover, so the visitor picks one.
  return name && suggest(name, companies, 1).length === 0 ? { missing: { name, instead: [] } } : {};
}

// Another company named in a question about this one, or undefined. It may be a guess, such
// as a brand, so the agent decides what to do with it.
export function otherCompany<T extends Listed>(text: string, ticker: string, companies: T[]): string | undefined {
  const own = companies.find((company) => company.ticker === ticker);
  let rest = text;
  for (const name of own ? namesOf(own, companies) : []) {
    rest = rest.replace(new RegExp(`(?<![a-z0-9])${name.replaceAll(" and ", " (?:and|&) ").replaceAll(" ", "[^a-z0-9]*")}(?![a-z0-9])`, "gi"), " it ");
  }
  return findCompany(rest, companies.filter((company) => company !== own))?.name ?? guessName(rest);
}
