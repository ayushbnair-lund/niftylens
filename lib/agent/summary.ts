// Turns a tool's full answer into one short line for the live timeline.

// Tool answers have different shapes, so fields are looked up loosely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Answer = any;

// Drops the "(up from ...)" part, to keep the line short.
const plain = (value: string) => value.split(" (")[0];

const SUMMARIES: Record<string, (a: Answer) => string> = {
  search_company: (a) => (a.covered ? `Found ${a.name}` : a.reply),
  get_snapshot: (a) =>
    `Price ${a.price}, P/E ${a.pe_last_four_quarters}, EV/EBITDA ${a.ev_ebitda}`,
  get_financials: (a) =>
    a.years[0].revenue
      ? `${a.years.length} years, ${a.years[0].year} revenue ${plain(a.years[0].revenue)}`
      : a.years[0].total_income
        ? `${a.years.length} years, ${a.years[0].year} total income ${plain(a.years[0].total_income)}`
        : `${a.years.length} years, ${a.years[0].year} net interest income ${plain(a.years[0].net_interest_income)}`,
  get_ratios: (a) =>
    a.years[0].ebitda_margin
      ? `${a.years.length} years, ${a.years[0].year} EBITDA margin ${plain(a.years[0].ebitda_margin)}, ROE ${plain(a.years[0].roe)}`
      : `${a.years.length} years, ${a.years[0].year} ROA ${plain(a.years[0].roa)}, ROE ${plain(a.years[0].roe)}`,
  compare_peers: (a) =>
    `${a.peers.length} peers, P/E ${a.company.pe} vs median ${a.peer_medians.pe}`,
  get_valuation_range: (a) =>
    a.fair_value_mid === "not available"
      ? "No fair value for this company"
      : `Fair value ${a.fair_value_low} to ${a.fair_value_high}`,
  get_dcf: (a) => (a.value_mid ? `DCF value ${a.value_low} to ${a.value_high}` : "No DCF for this company"),
  search_documents: (a) => `Found ${a.excerpts.length} passages`,
  get_price_history: (a) => `${a.period}: from ${a.start} to ${a.end}`,
};

export function summarize(tool: string, answer: Answer) {
  if (answer?.error) return "Not available";
  return SUMMARIES[tool]?.(answer) ?? "Done";
}
