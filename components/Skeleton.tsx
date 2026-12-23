// Grey shapes shown while a page reads the database. Each list of bars is roughly
// the size of what will replace it, so the page doesn't jump.
export function Skeleton({ bars, label }: { bars: string[]; label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      {bars.map((size, index) => (
        <div key={index} className={`skeleton rounded-xl bg-surface ${size}`} />
      ))}
    </div>
  );
}
