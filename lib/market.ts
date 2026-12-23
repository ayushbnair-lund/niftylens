// Is the stock exchange (NSE) open right now? Shown at the top of the app.

// Weekdays when it stays shut, from NSE's own circulars (NSE/FAOP/71777, and
// NSE/CMTR/72260 for 15 January). NSE publishes next year's list each December:
// add it here. Until then the app says "Trading hours", not "Market open".
const HOLIDAYS: Record<string, string[]> = {
  "2026": [
    "01-15", "01-26", "03-03", "03-26", "03-31", "04-03", "04-14", "05-01",
    "05-28", "06-26", "09-14", "10-02", "10-20", "11-10", "11-24", "12-25",
  ],
};

const OPENS = "09:15";
const CLOSES = "15:30";

export function marketStatus(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      year: "numeric", month: "2-digit", day: "2-digit",
      weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  const time = `${parts.hour}:${parts.minute}`;
  const inHours = !["Sat", "Sun"].includes(parts.weekday) && time >= OPENS && time < CLOSES;
  const holidays = HOLIDAYS[parts.year];
  const closed = !inHours || holidays?.includes(`${parts.month}-${parts.day}`);
  const label = closed ? "Market closed" : holidays ? "Market open" : "Trading hours";
  return { time, open: !closed, label };
}
