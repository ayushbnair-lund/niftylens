// The loading screen on your first visit. The counts are the real ones. The script and
// styles that show and remove it are in app/layout.tsx and app/globals.css.
export function Boot({ companies, documents }: { companies: number; documents: number }) {
  const lines = [`Loading ${companies} companies`, `Indexing ${documents} filings`, "Agent ready"];
  return (
    <div aria-hidden="true" className="boot fixed inset-0 z-50 content-end bg-background p-6 font-mono text-sm sm:p-10 sm:text-base">
      <ol className="space-y-2">
        {lines.map((line, index) => (
          <li key={line} style={{ "--line": index } as React.CSSProperties} className="flex gap-3 last:text-accent">
            <span className="text-faint">&gt;</span>
            {line}
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs text-faint">Click or press any key to skip</p>
    </div>
  );
}
