// Turns raw figures into text for the pages.

export const rupees = (value: number) => `₹${Math.round(value).toLocaleString("en-IN")}`;
export const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
export const signedPercent = (value: number) => `${value >= 0 ? "+" : "-"}${percent(Math.abs(value))}`;
export const times = (value: number) => `${value.toFixed(1)}x`;

// ₹14,23,456 crore reads better as ₹14.2 lakh crore.
export const crore = (value: number) =>
  value >= 100000 ? `₹${(value / 100000).toFixed(2)} lakh crore` : `${rupees(value)} crore`;

// "2026-12-22" becomes "22 December 2026".
export function niceDate(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// "HDFC Bank isn't in our coverage yet. Try ICICI Bank, SBI or Axis Bank instead."
export function notCovered(name: string, instead: string[]) {
  const last = instead.at(-1);
  const list = instead.length > 1 ? `${instead.slice(0, -1).join(", ")} or ${last}` : last;
  return `${name} isn't in our coverage yet.${list ? ` Try ${list} instead.` : ""}`;
}

// "Is Titan expensive?" and "is titan  expensive" count as the same question.
export const simplify = (question: string) => question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
