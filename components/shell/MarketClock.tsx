"use client"; // a clock, so it runs in the browser

import { useSyncExternalStore } from "react";
import { marketStatus } from "@/lib/browser/market";

// "Market open, 12:51 IST". The dot is filled while the exchange is trading.

function everyFewSeconds(tick: () => void) {
  const timer = setInterval(tick, 5000);
  return () => clearInterval(timer);
}
const read = () => {
  const { label, time, open } = marketStatus(new Date());
  return `${label}|${time}|${open ? "open" : ""}`;
};

export function MarketClock() {
  const now = useSyncExternalStore(everyFewSeconds, read, () => "");
  const [label, time, open] = now.split("|");
  // The server doesn't know the time you'll see this, so it leaves a gap.
  if (!now) return <span className="inline-block h-4 w-40" />;
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span
        aria-hidden="true"
        className={`size-2 rounded-full border ${open ? "border-accent bg-accent" : "border-faint"}`}
      />
      {label}
      <span className="font-mono tabular-nums text-foreground">{time} IST</span>
    </span>
  );
}
