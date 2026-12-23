// Where things are. Used by the sidebar, the phone tabs and the command palette.

export const GITHUB = "https://github.com/ayushbnair-lund/niftylens";

export const companyLink = (ticker: string) => `/app/company/${encodeURIComponent(ticker)}`;

// "/app/compare?t=TITAN,TRENT"
export const compareLink = (tickers: string[]) =>
  `/app/compare${tickers.length ? `?t=${tickers.map((ticker) => encodeURIComponent(ticker.replace(".NS", ""))).join(",")}` : ""}`;

export const researchLink = (ticker: string, question?: string) =>
  `/app/research/${encodeURIComponent(ticker)}${question ? `?q=${encodeURIComponent(question)}` : ""}`;

// Asks the agent now, even if a saved example answers the question.
export const liveLink = (ticker: string, question: string) => `${researchLink(ticker, question)}&live=1`;

export const PORTFOLIO = "https://ayush-nair-portfolio.vercel.app";
export const LINKEDIN = "https://www.linkedin.com/in/ayush-b-nair-52203125a/";
