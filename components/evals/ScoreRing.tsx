// A ring with one piece for each test question: green for a pass, red for a fail.
export function ScoreRing({ passes, className = "" }: { passes: boolean[]; className?: string }) {
  const passed = passes.filter(Boolean).length;
  const [size, radius] = [200, 88];
  const around = 2 * Math.PI * radius;
  const piece = around / passes.length;
  const gap = Math.min(4, piece * 0.25);
  // The fails go last, so they sit together.
  const ordered = [...passes].sort((a, b) => Number(b) - Number(a));
  return (
    <div className={`relative ${className}`}>
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${passed} of ${passes.length} questions passed`} className="w-full -rotate-90">
        {ordered.map((pass, index) => (
          <circle
            key={index}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={pass ? "var(--up)" : "var(--down)"}
            strokeWidth="13"
            strokeDasharray={`${piece - gap} ${around - piece + gap}`}
            strokeDashoffset={-index * piece}
          />
        ))}
      </svg>
      <p aria-hidden="true" className="absolute inset-0 grid place-content-center text-center">
        <span className="font-mono text-5xl font-medium tracking-tighter">
          {passed}
          <span className="text-2xl text-muted">/{passes.length}</span>
        </span>
        <span className="text-sm text-muted">passed</span>
      </p>
    </div>
  );
}
