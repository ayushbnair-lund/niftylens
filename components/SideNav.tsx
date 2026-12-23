// "On this page" links that stay beside a long page on wide screens.
export function SideNav({ sections }: { sections: string[][] }) {
  return (
    <nav aria-label="On this page" className="hidden print:hidden lg:block">
      <ul className="sticky top-10 space-y-2 border-l border-line pl-5 text-sm text-muted">
        {sections.map(([href, label]) => (
          <li key={href}>
            <a href={href} className="transition-colors hover:text-foreground">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
