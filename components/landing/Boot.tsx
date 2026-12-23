// The loading screen on your first visit. The script and styles that show and remove it
// are in app/layout.tsx and app/globals.css.
const lines = ["Loading companies", "Indexing filings", "Agent ready"];

export function Boot() {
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
