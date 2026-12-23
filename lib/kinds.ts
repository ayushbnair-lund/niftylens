// The four kinds of company. Money is the raw material of the last three, so they are
// judged on other figures than a company that makes or sells things.

export type Kind = "company" | "bank" | "nbfc" | "insurer";

export const isFinancial = (kind: Kind) => kind !== "company";

export const KIND_NAMES: Record<Kind, string> = {
  company: "company",
  bank: "bank",
  nbfc: "NBFC (a lender that isn't a bank)",
  insurer: "insurer",
};

// The four figures the short charts show, and the margin and growth in the big tables.
// Which column of the database each one reads is in lib/data/companies.ts.
export const HEADLINES: Record<Kind, { income: string; margin: string; growth: string; last: string }> = {
  company: { income: "Revenue", margin: "EBITDA margin", growth: "Revenue growth", last: "Free cash flow" },
  bank: { income: "Net interest income", margin: "Net interest margin", growth: "Net interest income growth", last: "Loans" },
  nbfc: { income: "Total income", margin: "Net interest margin", growth: "Income growth", last: "Loans" },
  insurer: { income: "Total income", margin: "Net margin", growth: "Income growth", last: "Claims and benefits" },
};
