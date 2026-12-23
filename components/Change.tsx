import { signedPercent } from "@/lib/format";

// A rise in green or a fall in red. The plus or minus sign says the same thing.
// A move too small to show, like -0.02%, is grey and has no sign.
export function Change({ value, className = "" }: { value: number | null; className?: string }) {
  if (value == null) return <span className={`text-faint ${className}`}>n/a</span>;
  if (Math.abs(value) < 0.0005) return <span className={`font-mono tabular-nums text-muted ${className}`}>0.0%</span>;
  return (
    <span className={`font-mono tabular-nums ${value >= 0 ? "text-up" : "text-down-text"} ${className}`}>
      {signedPercent(value)}
    </span>
  );
}
