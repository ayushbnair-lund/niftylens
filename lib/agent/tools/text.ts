// Turns numbers into finished text for the AI, so it never has to convert or compare
// anything itself. Used by every tool.

export const MISSING = "not available";

export type Maybe = number | null | undefined;

// Indian digit grouping: 4,23,984.
export function digits(value: number, decimals: number) {
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function rupees(value: Maybe, decimals = 1) {
  if (value == null) return MISSING;
  return `${value < 0 ? "-" : ""}₹${digits(Math.abs(value), decimals)}`;
}

export function crore(value: Maybe) {
  return value == null ? MISSING : `${rupees(value, 0)} crore`;
}

// Ratios are stored as decimals: 0.371 becomes "37.1%".
export function percent(value: Maybe, decimals = 1) {
  return value == null ? MISSING : `${digits(value * 100, decimals)}%`;
}

export function times(value: Maybe) {
  return value == null ? MISSING : `${digits(value, 1)}x`;
}

export function times2(value: Maybe) {
  return value == null ? MISSING : `${digits(value, 2)}x`;
}

// A value and how it moved: "₹6,971 crore (down from ₹9,368 crore in FY2025)". The AI
// once wrote "rise" for a fall, so the direction is worked out here too. It also put the
// wrong year on the older figure, so that year is named.
export function moved(write: (value: Maybe) => string, value: Maybe, before: Maybe, yearBefore: string) {
  const now = write(value);
  if (value == null || before == null) return now;
  if (now === write(before)) return `${now} (unchanged from ${yearBefore})`;
  return `${now} (${value > before ? "up" : "down"} from ${write(before)} in ${yearBefore})`;
}

// How far a value is from a benchmark: "2.6% above".
export function versus(value: Maybe, benchmark: Maybe) {
  if (value == null || benchmark == null || benchmark <= 0) return MISSING;
  const gap = (value / benchmark - 1) * 100;
  return `${digits(Math.abs(gap), 1)}% ${gap >= 0 ? "above" : "below"}`;
}
