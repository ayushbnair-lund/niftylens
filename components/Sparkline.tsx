// A tiny price line with no axes, for places where only the shape matters.
export function Sparkline({ values, label, className = "h-12 w-full" }: { values: number[]; label: string; className?: string }) {
  if (values.length < 2) return null;
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values
    .map((value, index) => `${((index / (values.length - 1)) * 100).toFixed(2)},${(38 - ((value - low) / span) * 36).toFixed(2)}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={label} className={className}>
      <polyline points={points} fill="none" stroke="var(--chart)" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
