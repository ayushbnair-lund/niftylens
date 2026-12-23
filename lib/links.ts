// Where things are. Used by the sidebar, the phone tabs and the command palette.

export const GITHUB = "https://github.com/ayushbnair-lund/niftylens";

export const companyLink = (ticker: string) => `/app/company/${encodeURIComponent(ticker)}`;

export const researchLink = (ticker: string, question?: string) =>
  `/app/research/${encodeURIComponent(ticker)}${question ? `?q=${encodeURIComponent(question)}` : ""}`;
